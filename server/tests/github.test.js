import assert from "node:assert/strict";
import crypto from "node:crypto";
import { createServer } from "node:http";
import { after, before, beforeEach, test } from "node:test";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import yazl from "yazl";

const zipOf = async (files) => {
  const zip = new yazl.ZipFile();
  // GitHub wraps a download in one folder.
  for (const [name, content] of Object.entries(files)) zip.addBuffer(Buffer.from(content), `repo-abc/${name}`);
  zip.end();
  const chunks = [];
  for await (const chunk of zip.outputStream) chunks.push(chunk);
  return Buffer.concat(chunks);
};

// A stand-in for GitHub. 1 is the connected person; installation 10 is their
// own account, 20 an organization where they may only see "acme/open".
const gh = { sha: "", files: {}, login: "dev", downloads: 0 };
const REPOS = {
  "dev/shop": { id: 100, name: "shop", full_name: "dev/shop", private: true, default_branch: "main" },
  "acme/open": { id: 200, name: "open", full_name: "acme/open", private: true, default_branch: "main" },
  "acme/secret": { id: 201, name: "secret", full_name: "acme/secret", private: true, default_branch: "main" },
};

const fake = createServer(async (req, res) => {
  const url = new URL(req.url, "http://x");
  const reply = (body, status = 200) => {
    res.writeHead(status, { "content-type": "application/json" });
    res.end(JSON.stringify(body));
  };
  const auth = req.headers.authorization || "";
  const path = url.pathname;

  if (path === "/login/oauth/access_token") {
    let body = "";
    for await (const chunk of req) body += chunk;
    return reply(JSON.parse(body).code === "good" ? { access_token: "user-token" } : { error: "bad_verification_code" });
  }
  if (path === "/user") return reply({ id: 1, login: gh.login });
  if (path === "/user/installations") {
    return reply({
      installations: [
        { id: 10, account: { id: 1, login: "dev", type: "User" } },
        { id: 20, account: { id: 2, login: "acme", type: "Organization" } },
      ],
    });
  }
  let match = path.match(/^\/app\/installations\/(\d+)\/access_tokens$/);
  if (match) {
    // Signed with the app's own key.
    jwt.verify(auth.slice(7), publicKey, { algorithms: ["RS256"] });
    return reply({ token: `install-${match[1]}` });
  }
  if (path === "/installation/repositories") {
    const owner = auth.endsWith("10") ? "dev/" : "acme/";
    const repositories = Object.values(REPOS).filter((repo) => repo.full_name.startsWith(owner));
    return reply({ total_count: repositories.length, repositories });
  }
  match = path.match(/^\/repos\/([^/]+\/[^/]+)(\/.*)?$/);
  if (match && REPOS[match[1]]) {
    const [, name, rest = ""] = match;
    if (!rest) return reply(REPOS[name]);
    if (rest.startsWith("/collaborators/")) {
      return name === "acme/open" ? reply({ permission: "read", user: { id: 1 } }) : reply({}, 404);
    }
    if (rest === "/commits/main") return reply({ sha: gh.sha });
    if (rest.startsWith("/zipball/")) {
      gh.downloads += 1;
      res.writeHead(200, { "content-type": "application/zip" });
      return res.end(await zipOf(gh.files));
    }
  }
  reply({ message: "Not Found" }, 404);
});
await new Promise((resolve) => fake.listen(0, resolve));

const { publicKey, privateKey } = crypto.generateKeyPairSync("rsa", {
  modulusLength: 2048,
  publicKeyEncoding: { type: "spki", format: "pem" },
  privateKeyEncoding: { type: "pkcs8", format: "pem" },
});
const address = `http://127.0.0.1:${fake.address().port}`;

Object.assign(process.env, {
  LOG_LEVEL: "silent",
  JWT_SECRET: "test-secret",
  ENABLE_PROJECTS: "true",
  BREVO_API_KEY: "",
  // Never called, but the app needs a value to start.
  GROQ_API_KEY: "test-key",
  GITHUB_APP_ID: "7",
  GITHUB_APP_SLUG: "codemind-test",
  GITHUB_CLIENT_ID: "client",
  GITHUB_CLIENT_SECRET: "secret",
  // Given as base64, one of the accepted forms.
  GITHUB_PRIVATE_KEY: Buffer.from(privateKey).toString("base64"),
  GITHUB_WEBHOOK_SECRET: "hook-secret",
  GITHUB_API_URL: address,
  GITHUB_WEB_URL: address,
  DAILY_UPLOADS_PER_USER: "100",
});

const { default: app } = await import("../app.js");
const { default: User } = await import("../models/User.js");
const { default: Project } = await import("../modules/projects/Project.js");
const { default: ProjectFile } = await import("../modules/projects/ProjectFile.js");
const { default: CodeChunk } = await import("../modules/index/CodeChunk.js");
const { default: Job } = await import("../modules/jobs/Job.js");
const { default: GithubConnection } = await import("../modules/github/GithubConnection.js");
const { runNextJob } = await import("../modules/jobs/queue.js");

let mongo, server, base, owner;

before(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  base = `http://127.0.0.1:${server.address().port}`;
  owner = await newUser("owner");
});

after(async () => {
  server.close();
  fake.close();
  await mongoose.disconnect();
  await mongo.stop();
});

beforeEach(() => {
  gh.sha = "sha-1";
  gh.files = { "a.js": 'import "./b";\n', "b.js": "export const b = 1;\n", "c.js": "export const c = 1;\n" };
  gh.login = "dev";
});

const newUser = async (name) => {
  const user = await User.create({ name, email: `${name}@example.com`, password: "unused" });
  return { user, token: jwt.sign({ id: user._id, tv: 0 }, "test-secret") };
};

const call = async (method, path, { token, body } = {}) => {
  const response = await fetch(base + path, {
    method,
    headers: { ...(body && { "content-type": "application/json" }), ...(token && { authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  });
  return { status: response.status, body: await response.json().catch(() => null) };
};

const stateFor = async (user) => {
  const { body } = await call("GET", "/api/github/connect-url", { token: user.token });
  return new URL(body.authorizeUrl).searchParams.get("state");
};

const push = async (payload, { secret = "hook-secret", delivery = crypto.randomUUID(), event = "push" } = {}) => {
  const body = JSON.stringify(payload);
  const response = await fetch(`${base}/api/webhooks/github`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-github-event": event,
      "x-github-delivery": delivery,
      "x-hub-signature-256": `sha256=${crypto.createHmac("sha256", secret).update(body).digest("hex")}`,
    },
    body,
  });
  return { status: response.status, body: await response.json() };
};

const drain = async () => {
  while (await runNextJob());
};

test("GitHub is linked only by the person who started linking it", async () => {
  const other = await newUser("intruder");
  // Someone else's state, as in a link sent to a victim.
  const stolen = await call("POST", "/api/github/connect", { token: owner.token, body: { code: "good", state: await stateFor(other) } });
  assert.equal(stolen.status, 400);
  // A state value is not a sign-in token.
  assert.equal((await call("GET", "/api/github/status", { token: await stateFor(owner) })).status, 401);
  const badCode = await call("POST", "/api/github/connect", { token: owner.token, body: { code: "bad", state: await stateFor(owner) } });
  assert.equal(badCode.status, 400);
  assert.equal(await GithubConnection.countDocuments(), 0);

  const done = await call("POST", "/api/github/connect", { token: owner.token, body: { code: "good", state: await stateFor(owner) } });
  assert.equal(done.status, 200);
  const { body } = await call("GET", "/api/github/status", { token: owner.token });
  assert.equal(body.connection.login, "dev");
  assert.equal(body.connection.installations.length, 2);
});

test("only repositories the person may see are listed or imported", async () => {
  const list = await call("GET", "/api/github/repositories?installationId=20", { token: owner.token });
  assert.deepEqual(list.body.repositories.map((repo) => repo.fullName), ["acme/open"]);

  const hidden = await call("POST", "/api/github/import", { token: owner.token, body: { installationId: 20, fullName: "acme/secret" } });
  assert.equal(hidden.status, 404);
  const unsafe = await call("POST", "/api/github/import", { token: owner.token, body: { installationId: 10, fullName: "../x" } });
  assert.equal(unsafe.status, 400);
  assert.equal((await call("GET", "/api/github/repositories?installationId=99", { token: owner.token })).status, 404);
  assert.equal(await Project.countDocuments(), 0);
});

test("a push re-indexes only the files that changed", async () => {
  const imported = await call("POST", "/api/github/import", { token: owner.token, body: { installationId: 10, fullName: "dev/shop" } });
  assert.equal(imported.status, 202);
  const id = imported.body.project.id;
  await drain();

  let project = await Project.findById(id).lean();
  assert.deepEqual([project.indexStatus, project.fileCount, project.github.lastSha], ["ready", 3, "sha-1"]);
  const chunkIds = async () =>
    Object.fromEntries((await CodeChunk.find({ project: id }).lean()).map((chunk) => [chunk.path, String(chunk._id)]));
  const before = await chunkIds();

  gh.sha = "sha-2";
  gh.files = { "a.js": gh.files["a.js"], "b.js": "export const b = 2;\n", "d.js": "export const d = 1;\n" };
  const pushed = await push({ ref: "refs/heads/main", installation: { id: 10 }, repository: { id: 100 } });
  assert.deepEqual([pushed.status, pushed.body.queued], [202, 1]);
  await drain();

  project = await Project.findById(id).lean();
  assert.equal(project.github.lastSha, "sha-2");
  assert.deepEqual(
    [project.lastImport.added, project.lastImport.changed, project.lastImport.unchanged, project.lastImport.removed],
    [1, 1, 1, 1]
  );
  const now = await chunkIds();
  assert.equal(now["a.js"], before["a.js"]);
  assert.notEqual(now["b.js"], before["b.js"]);
  assert.equal(now["c.js"], undefined);
  assert.equal(await ProjectFile.countDocuments({ project: id }), 3);

  // Nothing new: the repository isn't downloaded again.
  const downloads = gh.downloads;
  assert.equal((await call("POST", `/api/github/projects/${id}/sync`, { token: owner.token })).status, 202);
  await drain();
  assert.equal(gh.downloads, downloads);

  const stranger = await newUser("stranger");
  assert.equal((await call("POST", `/api/github/projects/${id}/sync`, { token: stranger.token })).status, 404);
});

test("unsigned, repeated and unrelated webhooks do nothing", async () => {
  const payload = { ref: "refs/heads/main", installation: { id: 10 }, repository: { id: 100 } };
  await Job.deleteMany({});

  assert.equal((await push(payload, { secret: "wrong" })).status, 401);
  assert.equal((await fetch(`${base}/api/webhooks/github`, { method: "POST" })).status, 401);
  assert.equal((await push({ ...payload, ref: "refs/heads/feature" })).body.queued, 0);
  assert.equal(await Job.countDocuments(), 0);

  await push(payload, { delivery: "same" });
  assert.equal((await push(payload, { delivery: "same" })).body.duplicate, true);
  await push(payload);
  // Two pushes before the job runs need only one job.
  assert.equal(await Job.countDocuments(), 1);
  await drain();
});

test("removing the app stops syncing, and the files are kept", async () => {
  const project = await Project.findOne({ user: owner.user._id });
  await push({ action: "deleted", installation: { id: 10 } }, { event: "installation" });

  gh.sha = "sha-3";
  await call("POST", `/api/github/projects/${project._id}/sync`, { token: owner.token });
  await drain();

  const after = await Project.findById(project._id).lean();
  assert.equal(after.indexStatus, "failed");
  assert.match(after.error, /Connect GitHub again/);
  assert.equal(await ProjectFile.countDocuments({ project: project._id }), 3);
});

test("without the app settings the feature says it is unavailable", async () => {
  const secret = process.env.GITHUB_WEBHOOK_SECRET;
  delete process.env.GITHUB_WEBHOOK_SECRET;
  try {
    assert.equal((await call("GET", "/api/github/status", { token: owner.token })).body.available, false);
    assert.equal((await call("GET", "/api/github/connect-url", { token: owner.token })).status, 404);
    assert.equal((await push({})).status, 404);
  } finally {
    process.env.GITHUB_WEBHOOK_SECRET = secret;
  }
});
