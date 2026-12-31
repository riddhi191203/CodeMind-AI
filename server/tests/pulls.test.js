import assert from "node:assert/strict";
import crypto from "node:crypto";
import { createServer } from "node:http";
import { after, before, test } from "node:test";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";

const PATCH = [
  "@@ -1,4 +1,5 @@",
  " const items = [];",
  "-const total = 0;",
  "+let total = 0;",
  "+const token = 'ghp_abcdefghijklmnopqrstuvwxyz0123456789';",
  " export const add = (item) => {",
  "@@ -20,3 +21,4 @@ export const add",
  "   items.push(item);",
  "+  total = item.price;",
  " };",
].join("\n");

const gh = { head: "sha-1", permission: "write", posted: [], refuse: 0 };
const ai = { reply: "", requests: [] };

const listen = async (handler) => {
  const server = createServer(async (req, res) => {
    let body = "";
    for await (const chunk of req) body += chunk;
    const reply = (data, status = 200) => {
      res.writeHead(status, { "content-type": "application/json" });
      res.end(JSON.stringify(data));
    };
    handler(req, body && JSON.parse(body), reply);
  });
  await new Promise((resolve) => server.listen(0, resolve));
  return server;
};

const pull = () => ({ number: 5, title: "Add totals", user: { login: "dev" }, draft: false, head: { sha: gh.head } });

const fakeGithub = await listen((req, body, reply) => {
  const path = req.url.split("?")[0];
  if (path.endsWith("/access_tokens")) return reply({ token: "t" });
  if (path === "/repos/acme/shop") return reply({ id: 100, full_name: "acme/shop" });
  if (path.includes("/collaborators/")) return reply({ permission: gh.permission, user: { id: 1 } });
  if (path === "/repos/acme/shop/pulls") return reply([pull()]);
  if (path === "/repos/acme/shop/pulls/5") return reply(pull());
  if (path === "/repos/acme/shop/pulls/5/files") {
    return reply([
      { filename: "cart.js", status: "modified", additions: 3, deletions: 1, patch: PATCH },
      { filename: "logo.png", status: "added", additions: 0, deletions: 0 },
      { filename: "big.js", status: "added", additions: 900, deletions: 0, patch: `@@ -0,0 +1 @@\n+${"x".repeat(20000)}` },
    ]);
  }
  if (path === "/repos/acme/shop/pulls/5/reviews") {
    if (gh.refuse) return reply({}, gh.refuse);
    gh.posted.push(body);
    return reply({ html_url: "https://github.com/acme/shop/pull/5#pullrequestreview-1" });
  }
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
const { default: GithubConnection } = await import("../modules/github/GithubConnection.js");
const { default: PullReview } = await import("../modules/github/PullReview.js");
const { anchorLine, parsePatch } = await import("../modules/github/diff.js");
const { safeText } = await import("../modules/github/reviewer.js");
const { removeProject } = await import("../modules/projects/remove.js");

let mongo, server, base, token, project, url;

before(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  base = address(server);

  const user = await User.create({ name: "owner", email: "owner@example.com", password: "x" });
  token = jwt.sign({ id: user._id, tv: 0 }, "test-secret");
  // An organization's repository, so the person's own permission counts.
  await GithubConnection.create({
    user: user._id,
    githubId: 1,
    login: "dev",
    installations: [{ installationId: 20, accountId: 2, accountLogin: "acme", accountType: "Organization" }],
  });
  project = await Project.create({
    user: user._id,
    name: "shop",
    source: "github",
    github: { installationId: 20, repoId: 100, fullName: "acme/shop", branch: "main" },
  });
  url = `/api/github/projects/${project._id}/pulls`;
});

after(async () => {
  server.close();
  fakeGithub.close();
  fakeGroq.close();
  await mongoose.disconnect();
  await mongo.stop();
});

const call = async (method, path, body, auth = token) => {
  const response = await fetch(base + path, {
    method,
    headers: { "content-type": "application/json", authorization: `Bearer ${auth}` },
    body: body && JSON.stringify(body),
  });
  return { status: response.status, body: await response.json() };
};

const comment = (values) => ({ path: "cart.js", severity: "major", title: "T", body: "B", ...values });

test("patch lines carry their numbers in the new file", () => {
  const lines = parsePatch(PATCH);
  assert.deepEqual(lines.filter((item) => item.type === "+").map((item) => item.line), [2, 3, 22]);
  assert.equal(anchorLine(lines, 22, "total = item.price;"), 22);
  // A wrong number is corrected from the quoted code; an invented one is refused.
  assert.equal(anchorLine(lines, 7, "total = item.price;"), 22);
  assert.equal(anchorLine(lines, 22, "not in the diff"), null);
  assert.equal(anchorLine(lines, 10, ""), null);
});

test("posted text cannot notify people or load images", () => {
  assert.equal(safeText("ask @octocat and @org/team ![x](http://e/p) <img>", 500), "ask `@octocat` and `@org/team` [x](http://e/p) &lt;img>");
  assert.equal(safeText("`@types/node` a@b.com", 100), "`@types/node` a@b.com");
});

test("a draft places comments on real diff lines and posts nothing", async () => {
  ai.reply = JSON.stringify({
    summary: "One bug.",
    comments: [
      comment({ line: 3, code: "  total = item.price;", severity: "critical", title: "Total is overwritten" }),
      comment({ line: 2, code: "let total = 0;", severity: "nit" }),
      comment({ line: 99, code: "nothing like this" }),
      comment({ path: "other.js", line: 1 }),
    ],
  });

  const list = await call("GET", url);
  assert.deepEqual(list.body.pulls.map((item) => item.number), [5]);

  const { status, body } = await call("POST", `${url}/5/review`, {});
  assert.equal(status, 200);
  assert.deepEqual(body.review.comments.map((item) => [item.line, item.severity]), [[22, "critical"], [2, "nit"]]);
  assert.equal(body.review.unplaced.length, 2);
  assert.deepEqual(body.review.reviewed, ["cart.js"]);
  assert.deepEqual(body.review.skipped.map((item) => item.path), ["logo.png", "big.js"]);

  const sent = JSON.stringify(ai.requests.at(-1));
  assert.ok(sent.includes("[REDACTED]") && !sent.includes("ghp_abc"));
  assert.equal(gh.posted.length, 0);
});

test("only the chosen comments are posted, once, to the reviewed commit", async () => {
  const publish = () => call("POST", `${url}/5/publish`, { commentIds: ["1"], summary: "Please look, @octocat" });

  gh.permission = "read";
  assert.equal((await publish()).status, 403);
  gh.permission = "write";

  gh.head = "sha-2";
  assert.equal((await publish()).status, 409);
  gh.head = "sha-1";

  gh.refuse = 403;
  const refused = await publish();
  assert.equal(refused.status, 403);
  assert.match(refused.body.message, /Read and write/);
  gh.refuse = 0;

  const done = await publish();
  assert.equal(done.status, 200);
  const [sent] = gh.posted;
  assert.deepEqual([sent.event, sent.commit_id], ["COMMENT", "sha-1"]);
  assert.deepEqual(sent.comments.map((item) => [item.path, item.line, item.side]), [["cart.js", 22, "RIGHT"]]);
  assert.match(sent.body, /`@octocat`/);

  assert.equal((await publish()).status, 409);
  assert.equal(gh.posted.length, 1);
});

test("an unreadable reply is an error, and other people's projects stay hidden", async () => {
  ai.reply = "Looks good to me!";
  assert.equal((await call("POST", `${url}/5/review`, {})).status, 502);

  const stranger = await User.create({ name: "s", email: "s@example.com", password: "x" });
  const other = jwt.sign({ id: stranger._id, tv: 0 }, "test-secret");
  assert.equal((await call("GET", url, undefined, other)).status, 404);

  await removeProject(project._id);
  assert.equal(await PullReview.countDocuments(), 0);
});
