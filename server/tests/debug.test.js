import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";

const ai = { reply: "", requests: [] };
const groq = createServer(async (req, res) => {
  let body = "";
  for await (const chunk of req) body += chunk;
  ai.requests.push(JSON.parse(body));
  res.writeHead(200, { "content-type": "application/json" });
  res.end(JSON.stringify({ choices: [{ message: { content: ai.reply } }] }));
});
await new Promise((resolve) => groq.listen(0, resolve));

Object.assign(process.env, {
  LOG_LEVEL: "silent",
  JWT_SECRET: "test-secret",
  ENABLE_PROJECTS: "true",
  BREVO_API_KEY: "",
  GROQ_API_KEY: "test-key",
  GROQ_BASE_URL: `http://127.0.0.1:${groq.address().port}`,
  DAILY_AI_PER_USER: "100",
});

const { default: app } = await import("../app.js");
const { default: User } = await import("../models/User.js");
const { default: Project } = await import("../modules/projects/Project.js");
const { default: ProjectFile } = await import("../modules/projects/ProjectFile.js");
const { default: DebugSession } = await import("../modules/debug/DebugSession.js");
const { indexProject } = await import("../modules/index/indexer.js");
const { groupErrors, matchFrames, parseFrames } = await import("../modules/debug/trace.js");
const { buildChanges } = await import("../modules/debug/patch.js");
const { removeProject } = await import("../modules/projects/remove.js");

const CART = [
  "export const total = (items) => {",
  "  let sum = 0;",
  "  for (let i = 0; i <= items.length; i++) {",
  "    sum += items[i].price;",
  "  }",
  "  return sum;",
  "};",
  "",
].join("\n");

let mongo, server, base, token, project;

before(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  base = `http://127.0.0.1:${server.address().port}`;

  const user = await User.create({ name: "dev", email: "dev@example.com", password: "x" });
  token = jwt.sign({ id: user._id, tv: 0 }, "test-secret");
  project = await Project.create({ user: user._id, name: "shop" });
  await ProjectFile.create({ project: project._id, path: "src/lib/cart.js", language: "javascript", content: CART });
  await indexProject(project._id);
});

after(async () => {
  server.close();
  groq.close();
  await mongoose.disconnect();
  await mongo.stop();
});

const call = async (method, path, body, auth = token) => {
  const response = await fetch(`${base}/api/projects/${project._id}${path}`, {
    method,
    headers: { "content-type": "application/json", authorization: `Bearer ${auth}` },
    body: body && JSON.stringify(body),
  });
  return { status: response.status, body: await response.json() };
};

test("stack frames are read from common languages and matched to files", () => {
  const paths = ["src/lib/cart.js", "app/views.py", "src/main/java/com/shop/Cart.java", "cmd/api/main.go", "a/util.js", "b/util.js"];
  const found = (text) => matchFrames(parseFrames(text), paths).map((frame) => [frame.path, frame.line]);

  assert.deepEqual(found("at total (/srv/app/src/lib/cart.js:4:17)"), [["src/lib/cart.js", 4]]);
  assert.deepEqual(found("at total (file:///C:/work/src/lib/cart.js:4:17)"), [["src/lib/cart.js", 4]]);
  assert.deepEqual(found("at t (https://shop.example.com/src/lib/cart.js?v=2:9:1)"), [["src/lib/cart.js", 9]]);
  assert.deepEqual(found('  File "/srv/app/views.py", line 12, in index'), [["app/views.py", 12]]);
  assert.deepEqual(found("\tat com.shop.Cart.total(Cart.java:7)"), [["src/main/java/com/shop/Cart.java", 7]]);
  assert.deepEqual(found("\t/home/x/cmd/api/main.go:21 +0x1d"), [["cmd/api/main.go", 21]]);

  const [library, ambiguous] = matchFrames(parseFrames("at x (/a/node_modules/dep/cart.js:1:1)\nat y (util.js:2:1)"), paths);
  assert.equal(library.path, null);
  assert.deepEqual([ambiguous.path, ambiguous.candidates], [null, ["a/util.js", "b/util.js"]]);
});

test("repeated log errors are grouped", () => {
  const log = "2026-01-01T10:00:00Z ERROR order 17 failed\n2026-01-01T10:00:09Z ERROR order 923 failed\nINFO ok\nTypeError: x is undefined";
  assert.deepEqual(groupErrors(log).map((group) => group.count), [2, 1]);
});

test("proposed edits become a patch that git can apply, and bad ones are refused", async () => {
  const content = `${Array.from({ length: 30 }, (_, i) => `const v${i + 1} = ${i + 1};`).join("\n")}\n`;
  const { changes, rejected } = await buildChanges(
    [
      { path: "v.js", find: "const v2 = 2;", replace: "const v2 = 20;\nconst extra = 0;" },
      { path: "v.js", find: "const v5 = 5;", replace: "const v5 = 50;" },
      { path: "v.js", find: "const v25 = 25;\n", replace: "" },
      { path: "v.js", find: "const v1", replace: "let v1" },
      { path: "v.js", find: "missing", replace: "x" },
      { path: "other.js", find: "a", replace: "b" },
    ],
    new Map([["v.js", { language: "javascript", content }]])
  );
  assert.equal(rejected.length, 3);
  assert.equal(changes[0].syntax, "ok");

  const folder = mkdtempSync(join(tmpdir(), "patch-"));
  try {
    writeFileSync(join(folder, "v.js"), content);
    writeFileSync(join(folder, "fix.patch"), `${changes[0].diff}\n`);
    execFileSync("git", ["apply", "fix.patch"], { cwd: folder });
    const patched = readFileSync(join(folder, "v.js"), "utf8").replace(/\r\n/g, "\n");
    assert.match(patched, /const v2 = 20;\nconst extra = 0;\n/);
    assert.match(patched, /const v24 = 24;\nconst v26 = 26;\n/);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }

  const broken = await buildChanges(
    [{ path: "v.js", find: "const v2 = 2;", replace: "const v2 = (;" }],
    new Map([["v.js", { language: "javascript", content }]])
  );
  assert.equal(broken.changes[0].syntax, "new errors");
});

test("an error is traced to its line and gets a suggested patch, never a claim of success", async () => {
  ai.reply = JSON.stringify({
    cause: "The loop runs one step past the end.",
    confidence: "high",
    evidence: [{ path: "src/lib/cart.js", line: 3, note: "<= length" }, { path: "made/up.js", line: 1 }],
    edits: [{ path: "src/lib/cart.js", find: "i <= items.length", replace: "i < items.length", why: "Stop at the end." }],
    check: "Call total([]).",
  });

  const error = "TypeError: Cannot read properties of undefined (reading 'price')\n    at total (/srv/src/lib/cart.js:4:17)\nkey ghp_abcdefghijklmnopqrstuvwxyz0123456789";
  const { status, body } = await call("POST", "/debug", { error });
  assert.equal(status, 200);

  const [attempt] = body.session.attempts;
  assert.equal(attempt.frames[0].path, "src/lib/cart.js");
  assert.deepEqual(attempt.evidence.map((item) => item.path), ["src/lib/cart.js"]);
  assert.match(attempt.changes[0].diff, /\+ {2}for \(let i = 0; i < items.length; i\+\+\) \{/);
  assert.equal(attempt.changes[0].syntax, "ok");
  assert.ok(!("verified" in attempt) && !("fixed" in attempt));

  const sent = JSON.stringify(ai.requests.at(-1));
  assert.ok(sent.includes("4|     sum += items[i].price;") && !sent.includes("ghp_abc"));
  // The project's own file is not changed.
  assert.equal((await ProjectFile.findOne({ project: project._id }).lean()).content, CART);

  const again = await call("POST", "/debug", { error: "Still: TypeError at cart.js:4", sessionId: body.session.id });
  assert.equal(again.body.session.attempts.length, 2);
  assert.match(JSON.stringify(ai.requests.at(-1)), /EARLIER SUGGESTION DID NOT SOLVE IT/);
  assert.equal((await call("GET", "/debug")).body.sessions.length, 1);
});

test("unreadable replies fail, strangers see nothing, and deleting the project removes it all", async () => {
  ai.reply = "It is probably fine.";
  assert.equal((await call("POST", "/debug", { error: "cart.js:4 broke" })).status, 502);
  assert.equal((await call("POST", "/debug", { error: "" })).status, 400);

  const stranger = await User.create({ name: "s", email: "s@example.com", password: "x" });
  assert.equal((await call("GET", "/debug", undefined, jwt.sign({ id: stranger._id, tv: 0 }, "test-secret"))).status, 404);

  await removeProject(project._id);
  assert.equal(await DebugSession.countDocuments(), 0);
});
