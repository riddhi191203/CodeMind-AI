import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";

Object.assign(process.env, {
  LOG_LEVEL: "silent",
  JWT_SECRET: "test-secret",
  GROQ_API_KEY: "test-key",
  ENABLE_PROJECTS: "true",
});

const { default: app } = await import("../app.js");
const { default: User } = await import("../models/User.js");
const { default: Snippet } = await import("../models/Snippet.js");
const { default: Review } = await import("../models/Review.js");
const { default: Project } = await import("../modules/projects/Project.js");
const { default: DebugSession } = await import("../modules/debug/DebugSession.js");

let mongo;
let server;
let base;

before(async () => {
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

const call = async (method, path, token, body) => {
  const response = await fetch(base + path, {
    method,
    headers: { ...(body && { "content-type": "application/json" }), ...(token && { authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  });
  return { status: response.status, body: await response.json() };
};

const account = async (name) => {
  const user = await User.create({ name, email: `${name}@example.com`, password: "unused" });
  return { user, token: jwt.sign({ id: user._id, tv: 0 }, "test-secret") };
};

const snippet = { title: "  Add  ", language: "python", code: "print(1)\n" };

test("a snippet can be saved, listed, changed and deleted only by its owner", async () => {
  const { user, token } = await account("owner");
  const other = await account("other");

  assert.equal((await call("GET", "/api/snippets")).status, 401);

  const made = await call("POST", "/api/snippets", token, { ...snippet, user: other.user.id });
  assert.equal(made.status, 201);
  assert.equal(made.body.snippet.title, "Add");
  const path = `/api/snippets/${made.body.snippet.id}`;
  assert.equal(String((await Snippet.findById(made.body.snippet.id)).user), String(user._id));

  const list = await call("GET", "/api/snippets", token);
  assert.equal(list.body.snippets.length, 1);
  assert.equal(list.body.snippets[0].code, undefined);
  assert.equal((await call("GET", path, token)).body.snippet.code, snippet.code);

  for (const [method, body] of [["GET"], ["PUT", snippet], ["DELETE"]]) {
    assert.equal((await call(method, path, other.token, body)).status, 404);
  }
  assert.equal((await call("GET", "/api/snippets/nonsense", token)).status, 404);
  assert.equal((await call("GET", "/api/snippets", other.token)).body.snippets.length, 0);

  const changed = await call("PUT", path, token, { ...snippet, title: "Sum" });
  assert.equal(changed.body.snippet.title, "Sum");
  assert.equal((await call("DELETE", path, token)).status, 200);
  assert.equal((await call("GET", path, token)).status, 404);
});

test("snippets are checked and counted", async () => {
  const { user, token } = await account("limits");

  for (const bad of [{ title: " " }, { code: "" }, { code: "x".repeat(20001) }, { language: "cobol" }]) {
    assert.equal((await call("POST", "/api/snippets", token, { ...snippet, ...bad })).status, 400);
  }

  await Snippet.insertMany(Array.from({ length: 50 }, () => ({ ...snippet, user: user._id })));
  assert.equal((await call("POST", "/api/snippets", token, snippet)).status, 409);
});

test("activity mixes every tool's work, newest first, and shows only the user's own", async () => {
  const { user, token } = await account("busy");
  const stranger = await account("stranger");
  const project = await Project.create({ user: user._id, name: "Shop" });
  const theirs = await Project.create({ user: stranger.user._id, name: "Secret" });

  await Review.create({ user: user._id, mode: "review", language: "go", createdAt: new Date(Date.now() - 60000) });
  await DebugSession.create({ project: project._id, title: "Cart total is wrong" });
  await DebugSession.create({ project: theirs._id, title: "Not yours" });

  const { body } = await call("GET", "/api/activity", token);
  assert.deepEqual(body.items.map((item) => item.type), ["debug", "report"]);
  assert.equal(body.items[0].detail, "Shop");
  assert.equal(body.items[0].link, `/projects/${project._id}?view=debug`);
  assert.equal((await call("GET", "/api/activity")).status, 401);
});

test("deleting the account removes its snippets", async () => {
  const user = await User.create({
    name: "Leaving",
    email: "leaving@example.com",
    password: (await import("bcryptjs")).default.hashSync("Str0ng!pass", 4),
  });
  const token = jwt.sign({ id: user._id, tv: 0 }, "test-secret");
  await call("POST", "/api/snippets", token, snippet);

  assert.equal((await call("DELETE", "/api/auth/account", token, { password: "Str0ng!pass" })).status, 200);
  assert.equal(await Snippet.countDocuments({ user: user._id }), 0);
});
