import assert from "node:assert/strict";
import { after, before, mock, test } from "node:test";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";

// Assigned, not defaulted: real keys from .env must never be used here.
Object.assign(process.env, {
  LOG_LEVEL: "silent",
  JWT_SECRET: "test-secret",
  GROQ_API_KEY: "test-key",
  ENABLE_PROJECTS: "true",
  CLIENT_URL: "http://client.test",
  BREVO_API_KEY: "key",
  EMAIL_FROM: "from@example.com",
  JDOODLE_CLIENT_ID: "",
  DAILY_RUNS_PER_USER: "3",
  DAILY_RUNS_TOTAL: "5",
});

const { default: app } = await import("../app.js");
const { default: User } = await import("../models/User.js");
const { default: Usage } = await import("../models/Usage.js");
const { default: Project } = await import("../modules/projects/Project.js");
const { consume } = await import("../utils/usage.js");

// Catch the emails instead of sending them.
const inbox = [];
const realFetch = globalThis.fetch;
mock.method(globalThis, "fetch", async (url, options) => {
  if (!String(url).startsWith("https://api.brevo.com")) return realFetch(url, options);
  inbox.push(JSON.parse(options.body));
  return new Response("{}", { status: 201 });
});

let mongo;
let server;
let base;

before(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  await Usage.init();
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
    headers: { ...(body && { "content-type": "application/json" }), ...(token && { authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  });
  return { status: response.status, body: await response.json().catch(() => null) };
};

const tokenFor = (user) => jwt.sign({ id: user._id, tv: 0 }, "test-secret");
// An account from before verification existed: no `emailVerified` field.
const oldUser = async (name) => {
  const user = await User.create({ name, email: `${name}@example.com`, password: "unused" });
  return { user, token: tokenFor(user) };
};
const linkToken = (email) => email.textContent.match(/verify-email\/([a-f0-9]+)/)[1];
const settle = () => new Promise((resolve) => setTimeout(resolve, 100));

test("a new account must confirm its email before spending quota", async () => {
  const signup = await call("POST", "/api/auth/register", {
    body: { name: "New", email: "new@example.com", password: "Str0ng!pass" },
  });
  const { token, user } = signup.body;
  assert.equal(user.emailVerified, false);
  assert.equal(inbox.at(-1).to[0].email, "new@example.com");

  for (const [path, body] of [
    ["/api/review/analyze", { code: "x" }],
    ["/api/review/translate", { code: "x", language: "go", targetLanguage: "c" }],
    ["/api/chat", { message: "hi" }],
    ["/api/editor/run", { code: "x", language: "python" }],
    ["/api/projects", { name: "p" }],
  ]) {
    const result = await call("POST", path, { token, body });
    assert.equal(result.status, 403, path);
    assert.equal(result.body.code, "EMAIL_UNVERIFIED");
  }
  // Reading is still allowed.
  assert.equal((await call("GET", "/api/review/history", { token })).status, 200);

  const link = linkToken(inbox.at(-1));
  assert.equal((await call("POST", "/api/auth/verify-email", { body: { token: "wrong" } })).status, 400);
  assert.equal((await call("POST", "/api/auth/verify-email", { body: { token: link } })).status, 200);
  assert.equal((await call("POST", "/api/auth/verify-email", { body: { token: link } })).status, 400);

  assert.equal((await call("GET", "/api/auth/profile", { token })).body.user.emailVerified, true);
  assert.equal((await call("POST", "/api/projects", { token, body: { name: "p" } })).status, 201);
});

test("a link can be asked for again, but not too often", async () => {
  const user = await User.create({ name: "r", email: "resend@example.com", password: "x", emailVerified: false });
  const resend = () => call("POST", "/api/auth/resend-verification", { token: tokenFor(user) });
  const sent = inbox.length;

  assert.equal((await resend()).status, 200);
  assert.equal((await resend()).status, 429);
  assert.equal(inbox.length, sent + 1);
});

test("expired links are refused", async () => {
  const user = await User.create({ name: "e", email: "expired@example.com", password: "x", emailVerified: false });
  await call("POST", "/api/auth/resend-verification", { token: tokenFor(user) });
  await User.updateOne({ _id: user._id }, { verifyExpires: new Date(0) });

  const result = await call("POST", "/api/auth/verify-email", { body: { token: linkToken(inbox.at(-1)) } });
  assert.equal(result.status, 400);
});

test("accounts made before verification keep working", async () => {
  const { token } = await oldUser("legacy");

  assert.equal((await call("GET", "/api/auth/profile", { token })).body.user.emailVerified, true);
  assert.equal((await call("POST", "/api/projects", { token, body: { name: "p" } })).status, 201);
});

test("daily limits stop one user, then everyone, and don't count failures", async () => {
  await Usage.deleteMany({});
  const first = await oldUser("first");
  const second = await oldUser("second");
  // With no JDoodle key this answers 503, which must not count.
  const run = (user) => call("POST", "/api/editor/run", { token: user.token, body: { code: "x", language: "python" } });

  for (let i = 0; i < 6; i++) {
    assert.equal((await run(first)).status, 503);
    await settle();
  }
  let usage = (await call("GET", "/api/auth/usage", { token: first.token })).body.usage;
  assert.deepEqual(usage.run, { used: 0, limit: 3 });
  assert.equal(usage.upload, undefined);
  assert.equal(usage.projects.limit, 5);

  for (let i = 0; i < 3; i++) assert.equal((await consume(first.user.id, "run")).ok, true);
  const mine = await run(first);
  assert.equal(mine.status, 429);
  assert.match(mine.body.message, /You've used today's 3 code runs/);

  assert.equal((await consume(second.user.id, "run")).ok, true);
  assert.equal((await consume(second.user.id, "run")).ok, true);
  const all = await run(second);
  assert.equal(all.status, 429);
  assert.match(all.body.message, /reached today's limit/);
  // Being turned away by the shared limit costs the user nothing.
  usage = (await call("GET", "/api/auth/usage", { token: second.token })).body.usage;
  assert.equal(usage.run.used, 2);
});

test("requests arriving together can't pass the limit", async () => {
  await Usage.deleteMany({});
  const results = await Promise.all(Array.from({ length: 20 }, () => consume("burst", "run")));

  assert.equal(results.filter((result) => result.ok).length, 3);
});

test("uploads pause when project storage is full", async () => {
  const { user, token } = await oldUser("full");
  const project = await Project.create({ user: user._id, name: "big", totalBytes: 301 * 1024 * 1024 });
  const form = new FormData();
  form.append("archive", new Blob(["x"]), "a.zip");

  const result = await fetch(`${base}/api/projects/${project.id}/upload`, {
    method: "POST",
    headers: { authorization: `Bearer ${token}` },
    body: form,
  });

  assert.equal(result.status, 507);
});
