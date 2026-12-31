import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";

process.env.GROQ_API_KEY ||= "test-key";
process.env.JWT_SECRET = "test-secret";
process.env.LOG_LEVEL = "silent";
// Keys from .env must never send real email from a test.
process.env.BREVO_API_KEY = "";

const { default: app } = await import("../app.js");
const { default: Review } = await import("../models/Review.js");

let mongo;
let server;
let base;

before(async () => {
  // A throwaway database, so tests never touch a real one.
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());

  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  server.close();
  await mongoose.disconnect();
  await mongo.stop();
});

const call = async (method, path, { token, body } = {}) => {
  const response = await fetch(base + path, {
    method,
    headers: {
      "content-type": "application/json",
      ...(token && { authorization: `Bearer ${token}` }),
    },
    body: body && JSON.stringify(body),
  });

  return { status: response.status, body: await response.json().catch(() => null) };
};

const register = (email, password = "Str0ng!pass") =>
  call("POST", "/api/auth/register", { body: { name: "Test User", email, password } });

test("protected routes reject anonymous requests", async () => {
  for (const path of ["/api/editor/run", "/api/review/analyze", "/api/chat"]) {
    assert.equal((await call("POST", path, { body: {} })).status, 401, path);
  }
});

test("registration enforces the password policy", async () => {
  const weak = await register("weak@example.com", "password");

  assert.equal(weak.status, 400);
  assert.match(weak.body.message, /uppercase/);
});

test("login ignores query objects instead of passing them to the database", async () => {
  await register("inject@example.com");
  const result = await call("POST", "/api/auth/login", {
    body: { email: { $ne: null }, password: "Str0ng!pass" },
  });

  assert.equal(result.status, 400);
});

test("changing the password signs out older sessions", async () => {
  const { body } = await register("change@example.com");
  const changed = await call("PUT", "/api/auth/password", {
    token: body.token,
    body: { currentPassword: "Str0ng!pass", newPassword: "N3wer!pass" },
  });

  assert.equal(changed.status, 200);
  assert.equal((await call("GET", "/api/auth/profile", { token: body.token })).status, 401);
  assert.equal((await call("GET", "/api/auth/profile", { token: changed.body.token })).status, 200);
});

test("reports are private until shared, and private again after", async () => {
  const owner = (await register("owner@example.com")).body;
  const other = (await register("other@example.com")).body;

  const { _id } = await Review.create({
    user: owner.user.id,
    language: "javascript",
    mode: "review",
    code: "const a = 1;",
    review: "Looks fine",
    errorMessage: "private log",
    report: { qualityScore: 90 },
  });

  assert.equal((await call("GET", `/api/review/${_id}`, { token: other.token })).status, 404);
  assert.equal((await call("POST", `/api/review/${_id}/share`, { token: other.token })).status, 404);

  const { body } = await call("POST", `/api/review/${_id}/share`, { token: owner.token });
  const shared = await call("GET", `/api/review/shared/${body.shareId}`);

  assert.equal(shared.status, 200);
  assert.equal(shared.body.review.user, undefined);
  assert.equal(shared.body.review.errorMessage, undefined);

  await call("DELETE", `/api/review/${_id}/share`, { token: owner.token });
  assert.equal((await call("GET", `/api/review/shared/${body.shareId}`)).status, 404);

  const stats = await call("GET", "/api/review/stats", { token: owner.token });
  assert.equal(stats.body.stats.averageScore, 90);
});

test("deleting an account needs the password and removes its reports", async () => {
  const { token, user } = (await register("delete@example.com")).body;
  await Review.create({ user: user.id, code: "x" });

  const wrong = await call("DELETE", "/api/auth/account", { token, body: { password: "nope" } });
  assert.equal(wrong.status, 400);

  const done = await call("DELETE", "/api/auth/account", { token, body: { password: "Str0ng!pass" } });
  assert.equal(done.status, 200);
  assert.equal(await Review.countDocuments({ user: user.id }), 0);
});

test("code runner validates its input and chat requires a message", async () => {
  const { token } = (await register("input@example.com")).body;

  const run = await call("POST", "/api/editor/run", { token, body: { code: "x", language: "cobol" } });
  const chat = await call("POST", "/api/chat", { token, body: { messages: [] } });
  const missing = await call("GET", "/api/review/not-an-id", { token });

  assert.deepEqual([run.status, chat.status, missing.status], [400, 400, 404]);
});

test("translation rejects bad requests before calling the AI", async () => {
  const { token } = (await register("translate@example.com")).body;
  const send = (body) => call("POST", "/api/review/translate", { token, body });

  const same = await send({ code: "x", language: "go", targetLanguage: "go" });
  const unknown = await send({ code: "x", language: "go", targetLanguage: "cobol" });
  const long = await send({ code: "x".repeat(20000), language: "go", targetLanguage: "c" });

  assert.deepEqual([same.status, unknown.status, long.status], [400, 400, 400]);
});
