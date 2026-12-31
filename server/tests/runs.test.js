import assert from "node:assert/strict";
import crypto from "node:crypto";
import { createServer } from "node:http";
import { after, before, test } from "node:test";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";

const gh = { permission: "write", dispatched: [], refuse: 0, runs: [], steps: [], log: "" };
const ai = { reply: "", requests: [] };

const listen = async (handler) => {
  const server = createServer(async (req, res) => {
    let body = "";
    for await (const chunk of req) body += chunk;
    const reply = (data, status = 200) => {
      res.writeHead(status, { "content-type": "application/json" });
      res.end(data === null ? undefined : typeof data === "string" ? data : JSON.stringify(data));
    };
    handler(req, body && JSON.parse(body), reply);
  });
  await new Promise((resolve) => server.listen(0, resolve));
  return server;
};

const fakeGithub = await listen((req, body, reply) => {
  const path = req.url.split("?")[0];
  if (path.endsWith("/access_tokens")) return reply({ token: "t" });
  if (path === "/repos/acme/shop") return reply({ id: 100, full_name: "acme/shop" });
  if (path.includes("/collaborators/")) return reply({ permission: gh.permission, user: { id: 1 } });
  if (gh.refuse) return reply({}, gh.refuse);
  if (path.endsWith("/dispatches")) {
    gh.dispatched.push(body);
    return reply(null, 204);
  }
  if (path.endsWith("/workflows/codemind-tests.yml")) return reply({ id: 9 });
  if (path.endsWith("/codemind-tests.yml/runs")) return reply({ workflow_runs: gh.runs });
  if (path.endsWith("/runs/7/jobs")) return reply({ jobs: [{ id: 8, steps: gh.steps }] });
  if (path.endsWith("/jobs/8/logs")) return reply(gh.log);
  reply({}, 404);
});

const fakeGroq = await listen((req, body, reply) => {
  ai.requests.push(body);
  reply({ choices: [{ message: { content: ai.reply } }] });
});

const { privateKey } = crypto.generateKeyPairSync("rsa", {
  modulusLength: 2048,
  publicKeyEncoding: { type: "spki", format: "pem" },
  privateKeyEncoding: { type: "pkcs8", format: "pem" },
});
const address = (server) => `http://127.0.0.1:${server.address().port}`;

Object.assign(process.env, {
  LOG_LEVEL: "silent",
  JWT_SECRET: "test-secret",
  ENABLE_PROJECTS: "true",
  BREVO_API_KEY: "",
  GROQ_API_KEY: "test-key",
  GROQ_BASE_URL: address(fakeGroq),
  GITHUB_APP_ID: "7",
  GITHUB_APP_SLUG: "codemind-test",
  GITHUB_CLIENT_ID: "client",
  GITHUB_CLIENT_SECRET: "secret",
  GITHUB_PRIVATE_KEY: privateKey,
  GITHUB_WEBHOOK_SECRET: "hook-secret",
  GITHUB_API_URL: address(fakeGithub),
  GITHUB_WEB_URL: address(fakeGithub),
  DAILY_AI_PER_USER: "100",
});

const { default: app } = await import("../app.js");
const { default: User } = await import("../models/User.js");
const { default: Project } = await import("../modules/projects/Project.js");
const { default: ProjectFile } = await import("../modules/projects/ProjectFile.js");
const { default: GithubConnection } = await import("../modules/github/GithubConnection.js");
const { default: TestDraft } = await import("../modules/tests/TestDraft.js");
const { default: DebugSession } = await import("../modules/debug/DebugSession.js");
const { default: TestRun } = await import("../modules/runs/TestRun.js");
const { outcomeOf, outputOf } = await import("../modules/runs/results.js");
const { removeProject } = await import("../modules/projects/remove.js");

let mongo, server, base, token, stranger, project, url;

const call = async (method, path, body, as = token) => {
  const response = await fetch(base + path, {
    method,
    headers: { ...(body && { "content-type": "application/json" }), authorization: `Bearer ${as}` },
    body: body && JSON.stringify(body),
  });
  return { status: response.status, body: await response.json() };
};

const account = async (name) => {
  const user = await User.create({ name, email: `${name}@example.com`, password: "unused" });
  return { user, token: jwt.sign({ id: user._id, tv: 0 }, "test-secret") };
};

before(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  base = address(server);

  const owner = await account("owner");
  token = owner.token;
  stranger = (await account("stranger")).token;
  await GithubConnection.create({
    user: owner.user._id,
    githubId: 1,
    login: "dev",
    installations: [{ installationId: 10, accountId: 2, accountLogin: "acme", accountType: "Organization" }],
  });
  project = await Project.create({
    user: owner.user._id,
    name: "shop",
    source: "github",
    indexStatus: "ready",
    github: { installationId: 10, repoId: 100, fullName: "acme/shop", branch: "main", lastSha: "abc123" },
  });
  url = `/api/projects/${project._id}`;
  await ProjectFile.create({ project: project._id, path: "src/cart.js", language: "javascript", content: "export const total = 1;\n", hash: "h", size: 24, symbols: [] });
  await TestDraft.create({ project: project._id, path: "src/cart.js", testPath: "src/cart.test.js", framework: "node:test", code: "// the test\n" });
});

after(async () => {
  server.close();
  fakeGithub.close();
  fakeGroq.close();
  await mongoose.disconnect();
  await mongo.stop();
});

const step = (name, conclusion = "success") => ({ name, conclusion });

test("results come from the steps that ran, and a fix needs fail then pass", () => {
  const results = (one, two) => [1, 2].flatMap((n) => ["passed", "failed"].map((r) => step(`Result ${n}: ${r}`, [one, two][n - 1] === r ? "success" : "skipped")));

  assert.equal(outcomeOf("tests", results("passed")), "passed");
  assert.equal(outcomeOf("tests", results("failed")), "failed");
  assert.equal(outcomeOf("tests", results()), "error");
  assert.equal(outcomeOf("fix", results("failed", "passed")), "verified");
  assert.equal(outcomeOf("fix", results("failed", "failed")), "still failing");
  assert.equal(outcomeOf("fix", results("passed", "passed")), "not reproduced");
  // The change did not apply, so there was no second test.
  assert.equal(outcomeOf("fix", results("failed")), "error");
});

test("only the test output is taken from a log", () => {
  const at = "2026-01-01T00:00:00.0000000Z ";
  const log = ['echo "<$mark 1>"', "<CODEMIND 1>", "\u001b[31m1 failed\u001b[0m", "</CODEMIND 1>", "Cleaning up"].map((line) => at + line).join("\r\n");
  assert.equal(outputOf(log), "1 failed");
  assert.equal(outputOf(`${at}npm ERR! nothing to install`), "npm ERR! nothing to install");
});

test("a written test is sent to the owner's workflow and its result recorded", async () => {
  const setup = await call("GET", `${url}/runs/setup`);
  assert.equal(setup.body.state, "ready");
  assert.match(setup.body.workflow, /permissions:\n  contents: read/);
  assert.match(setup.body.createUrl, /acme\/shop\/new\/main\?filename=/);

  const made = await call("POST", `${url}/runs`, { kind: "tests", path: "src/cart.js", code: "evil()" });
  assert.equal(made.status, 202);
  const sent = gh.dispatched.at(-1);
  assert.equal(sent.ref, "main");
  assert.deepEqual({ ...sent.inputs, id: "x" }, { id: "x", sha: "abc123", framework: "node", test_path: "src/cart.test.js", test_code: "// the test\n" });

  const path = `${url}/runs/${made.body.run.id}`;
  assert.equal((await call("GET", path)).body.run.status, "waiting");

  gh.runs = [{ id: 7, display_title: `CodeMind ${sent.inputs.id}`, status: "in_progress", html_url: "https://github.test/run/7" }];
  assert.equal((await call("GET", path)).body.run.status, "running");

  gh.runs[0].status = "completed";
  gh.steps = [step("Result 1: passed")];
  gh.log = "<CODEMIND 1>\nok 1 gsk_" + "a".repeat(45) + "\n</CODEMIND 1>\n";
  const done = (await call("GET", path)).body.run;
  assert.equal(done.outcome, "passed");
  assert.equal(done.output, "ok 1 [REDACTED]");
  assert.equal((await call("GET", `${url}/runs`)).body.runs.length, 1);

  assert.equal((await call("GET", path, null, stranger)).status, 404);
  assert.equal((await call("POST", `${url}/runs`, { kind: "tests", path: "src/cart.js" }, stranger)).status, 404);
});

test("a run is refused without write access, permission or a repository", async () => {
  const start = () => call("POST", `${url}/runs`, { kind: "tests", path: "src/cart.js" });
  const count = gh.dispatched.length;

  gh.permission = "read";
  assert.equal((await start()).status, 403);
  gh.permission = "write";

  gh.refuse = 403;
  assert.match((await start()).body.message, /Actions permission/);
  assert.equal((await call("GET", `${url}/runs/setup`)).body.state, "permission");
  gh.refuse = 404;
  assert.match((await start()).body.message, /workflow is not on your default branch/);
  assert.equal((await call("GET", `${url}/runs/setup`)).body.state, "workflow");
  gh.refuse = 0;
  assert.equal(gh.dispatched.length, count);

  const zip = await Project.create({ user: project.user, name: "zip" });
  assert.equal((await call("POST", `/api/projects/${zip._id}/runs`, { kind: "tests", path: "src/cart.js" })).status, 400);
  assert.equal((await call("POST", `${url}/runs`, { kind: "tests" })).status, 400);
});

test("a failed test is corrected only when the test is at fault", async () => {
  const path = `${url}/tests/fix`;
  const body = { path: "src/cart.js" };
  await ProjectFile.updateOne({ project: project._id, path: "src/cart.js" }, { symbols: [{ name: "total", kind: "function", startLine: 1, endLine: 1 }] });
  await TestRun.deleteMany({});
  await TestDraft.updateOne({ project: project._id }, { code: "// the test\n" });
  assert.match((await call("POST", path, body)).body.message, /Run the test first/);

  const made = await call("POST", `${url}/runs`, { kind: "tests", path: "src/cart.js" });
  await TestRun.updateOne({ _id: made.body.run.id }, { status: "done", outcome: "failed", output: "Expected 1, received 0" });

  ai.reply = "FAULT: code\nThe total is never added up.\n```js\nweaker()\n```";
  const blamed = await call("POST", path, body);
  assert.equal(blamed.body.explanation, "The total is never added up.");
  assert.equal((await TestDraft.findOne({ project: project._id })).code, "// the test\n");
  assert.match(ai.requests.at(-1).messages[1].content, /Expected 1, received 0/);

  ai.reply = "FAULT: test\n```js\n// waits properly\n```\n- It did not wait.";
  const fixed = await call("POST", path, body);
  assert.equal(fixed.body.draft.code, "// waits properly\n");
  assert.match(fixed.body.draft.notes, /It did not wait/);
  // The old run was of the old test.
  assert.match((await call("POST", path, body)).body.message, /Run the test first/);
  assert.equal((await call("POST", path, body, stranger)).status, 404);
});

test("a fix is checked with a test written for the bug", async () => {
  const diff = "--- a/src/cart.js\n+++ b/src/cart.js\n@@ -1,1 +1,1 @@\n-export const total = 1;\n+export const total = 2;";
  const session = await DebugSession.create({
    project: project._id,
    title: "Wrong total",
    attempts: [{ error: "total is 1", cause: "off by one", changes: [{ path: "src/cart.js", diff }] }],
  });
  const fix = { kind: "fix", sessionId: String(session._id), attempt: 0 };

  assert.match((await call("POST", `${url}/runs`, fix)).body.message, /Write a test/);

  ai.reply = "```js\n// shows the bug\n```";
  const written = await call("POST", `${url}/debug/${session._id}/test`, { attempt: 0 });
  assert.equal(written.body.repro.testPath, "src/cart.bug.test.js");
  assert.equal((await DebugSession.findById(session._id).lean()).attempts[0].repro.code, "// shows the bug\n");

  const made = await call("POST", `${url}/runs`, fix);
  const sent = gh.dispatched.at(-1).inputs;
  assert.equal(sent.patch, `${diff}\n`);
  assert.equal(sent.test_code, "// shows the bug\n");

  gh.runs = [{ id: 7, display_title: `CodeMind ${sent.id}`, status: "completed", html_url: "u" }];
  gh.steps = [step("Result 1: failed"), step("Result 2: passed")];
  assert.equal((await call("GET", `${url}/runs/${made.body.run.id}`)).body.run.outcome, "verified");

  await removeProject(project._id);
  assert.equal(await TestRun.countDocuments({ project: project._id }), 0);
});
