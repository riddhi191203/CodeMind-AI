import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import yazl from "yazl";

Object.assign(process.env, { LOG_LEVEL: "silent", JWT_SECRET: "test-secret", ENABLE_PROJECTS: "true", BREVO_API_KEY: "" });
process.env.GROQ_API_KEY ||= "test-key";

const { default: app } = await import("../app.js");
const { default: User } = await import("../models/User.js");
const { default: Project } = await import("../modules/projects/Project.js");
const { default: ProjectFile } = await import("../modules/projects/ProjectFile.js");
const { default: Job } = await import("../modules/jobs/Job.js");
const { runNextJob } = await import("../modules/jobs/queue.js");
const { readArchive } = await import("../modules/projects/zip.js");
const { redactSecrets, skipReason } = await import("../modules/projects/filters.js");

let mongo;
let server;
let base;

before(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  await ProjectFile.init();
  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  server.close();
  await mongoose.disconnect();
  await mongo.stop();
});

const makeZip = async (entries) => {
  const zip = new yazl.ZipFile();
  for (const [name, content, options] of entries) zip.addBuffer(Buffer.from(content), name, options);
  zip.end();
  const chunks = [];
  for await (const chunk of zip.outputStream) chunks.push(chunk);
  return Buffer.concat(chunks);
};

const call = async (method, path, { token, body, zip } = {}) => {
  let payload = body && JSON.stringify(body);
  if (zip) {
    payload = new FormData();
    payload.append("archive", new Blob([zip]), "project.zip");
  }
  const response = await fetch(base + path, {
    method,
    headers: { ...(body && { "content-type": "application/json" }), ...(token && { authorization: `Bearer ${token}` }) },
    body: payload,
  });
  return { status: response.status, body: await response.json().catch(() => null) };
};

const newUser = async (name) => {
  const user = await User.create({ name, email: `${name}@example.com`, password: "unused" });
  return { user, token: jwt.sign({ id: user._id, tv: 0 }, "test-secret") };
};

const newProject = async (token, name = "Demo") =>
  (await call("POST", "/api/projects", { token, body: { name } })).body.project.id;

const upload = async (token, id, entries) => {
  const result = await call("POST", `/api/projects/${id}/upload`, { token, zip: await makeZip(entries) });
  while (await runNextJob());
  return result;
};

const get = async (token, id) => (await call("GET", `/api/projects/${id}`, { token })).body.project;

test("an uploaded ZIP can be browsed, without junk or secrets", async () => {
  const { token } = await newUser("browse");
  const id = await newProject(token);

  const sent = await upload(token, id, [
    ["repo-main/src/app.js", "const key = 'AKIAABCDEFGHIJKLMNOP';\n"],
    ["repo-main/README.md", "# Demo"],
    ["repo-main/.env", "SECRET=1"],
    ["repo-main/.env.example", "SECRET="],
    ["repo-main/node_modules/x/index.js", "x"],
    ["repo-main/logo.png", "png"],
    ["repo-main/blob.dat", "a\0b"],
    ["repo-main/big.js", "x".repeat(200 * 1024 + 1)],
    ["repo-main/link", "/etc/passwd", { mode: 0o120777 }],
  ]);
  assert.equal(sent.status, 202);

  const project = await get(token, id);
  assert.equal(project.indexStatus, "ready");
  assert.equal(project.progress, 100);
  assert.equal(project.lastImport.added, 3);
  assert.equal(project.lastImport.skipped.count, 6);

  const { files } = (await call("GET", `/api/projects/${id}/tree`, { token })).body;
  assert.deepEqual(files.map((file) => file.path), [".env.example", "README.md", "src/app.js"]);

  const file = await call("GET", `/api/projects/${id}/file?path=src/app.js`, { token });
  assert.equal(file.body.file.content, "const key = '[REDACTED]';\n");
  assert.equal(file.body.file.language, "javascript");
  assert.equal((await call("GET", `/api/projects/${id}/file?path=.env`, { token })).status, 404);

  // Nothing is left waiting once the job is done.
  assert.equal(await mongoose.connection.db.collection("uploads.files").countDocuments(), 0);
});

test("a second upload writes only what changed", async () => {
  const { token } = await newUser("again");
  const id = await newProject(token);
  await upload(token, id, [["a.js", "1"], ["b.js", "2"], ["c.js", "3"]]);
  const before = await ProjectFile.findOne({ project: id, path: "a.js" }).lean();

  await upload(token, id, [["a.js", "1"], ["b.js", "20"], ["d.js", "4"]]);

  const { lastImport } = await get(token, id);
  assert.deepEqual(
    [lastImport.added, lastImport.changed, lastImport.unchanged, lastImport.removed],
    [1, 1, 1, 1]
  );
  const after = await ProjectFile.findOne({ project: id, path: "a.js" }).lean();
  assert.deepEqual(after.updatedAt, before.updatedAt);
});

test("a bad upload fails with a reason and keeps the earlier files", async () => {
  const { token } = await newUser("bad");
  const id = await newProject(token);
  await upload(token, id, [["a.js", "1"]]);

  await call("POST", `/api/projects/${id}/upload`, { token, zip: Buffer.from("not a zip") });
  while (await runNextJob());

  const project = await get(token, id);
  assert.equal(project.indexStatus, "failed");
  assert.match(project.error, /not a readable ZIP/);
  assert.equal(await ProjectFile.countDocuments({ project: id }), 1);
  assert.equal((await Job.findOne({ project: id, status: "failed" })).attempts, 1);
});

test("one upload at a time per project, and only real uploads", async () => {
  const { token } = await newUser("busy");
  const id = await newProject(token);
  const zip = await makeZip([["a.js", "1"]]);

  assert.equal((await call("POST", `/api/projects/${id}/upload`, { token })).status, 400);
  assert.equal((await call("POST", `/api/projects/${id}/upload`, { token, zip })).status, 202);
  assert.equal((await call("POST", `/api/projects/${id}/upload`, { token, zip })).status, 409);
  while (await runNextJob());
});

test("a job abandoned by a stopped server is picked up again", async () => {
  const { token } = await newUser("restart");
  const id = await newProject(token);
  await call("POST", `/api/projects/${id}/upload`, { token, zip: await makeZip([["a.js", "1"]]) });
  await Job.updateOne({ project: id }, { status: "running", attempts: 1, lockedUntil: new Date(0) });

  while (await runNextJob());

  assert.equal((await get(token, id)).indexStatus, "ready");
});

test("another user can't see or touch a project", async () => {
  const owner = await newUser("owner");
  const other = await newUser("intruder");
  const id = await newProject(owner.token);
  await upload(owner.token, id, [["a.js", "1"]]);
  const zip = await makeZip([["a.js", "hacked"]]);

  for (const [method, path, extra] of [
    ["GET", ""],
    ["PATCH", "", { body: { name: "mine" } }],
    ["DELETE", ""],
    ["POST", "/upload", { zip }],
    ["GET", "/tree"],
    ["GET", "/file?path=a.js"],
  ]) {
    const result = await call(method, `/api/projects/${id}${path}`, { token: other.token, ...extra });
    assert.equal(result.status, 404, `${method} ${path}`);
    assert.equal((await call(method, `/api/projects/${id}${path}`, extra)).status, 401);
  }

  assert.equal((await call("GET", "/api/projects", { token: other.token })).body.projects.length, 0);
  assert.equal((await ProjectFile.findOne({ project: id })).content, "1");
});

test("project count and names are limited", async () => {
  const { token } = await newUser("limits");
  for (let i = 0; i < 5; i++) await newProject(token, `p${i}`);

  const sixth = await call("POST", "/api/projects", { token, body: { name: "p6" } });
  const blank = await call("POST", "/api/projects", { token, body: { name: "  " } });

  assert.deepEqual([sixth.status, blank.status], [400, 400]);
});

test("deleting a project or an account removes its data", async () => {
  const { user, token } = await newUser("cleanup");
  await User.updateOne({ _id: user._id }, { password: (await import("bcryptjs")).default.hashSync("Str0ng!pass", 4) });
  const first = await newProject(token);
  const second = await newProject(token);
  await upload(token, first, [["a.js", "1"]]);
  await upload(token, second, [["a.js", "1"]]);

  assert.equal((await call("DELETE", `/api/projects/${first}`, { token })).status, 200);
  assert.equal(await ProjectFile.countDocuments({ project: first }), 0);

  await call("DELETE", "/api/auth/account", { token, body: { password: "Str0ng!pass" } });
  assert.equal(await Project.countDocuments({ user: user._id }), 0);
  assert.equal(await ProjectFile.countDocuments({ project: second }), 0);
});

test("archives over the limits are refused, and damaged ones are not trusted", async () => {
  const many = Array.from({ length: 2001 }, (_, i) => [`f${i}.js`, "1"]);
  await assert.rejects(readArchive(await makeZip(many)), /too large/);
  await assert.rejects(readArchive(await makeZip([["logo.png", "x"]])), /No source files/);

  // A path that climbs out of the folder.
  const evil = await makeZip([["aa/evil.js", "1"]]);
  for (let at = evil.indexOf("aa/evil.js"); at !== -1; at = evil.indexOf("aa/evil.js", at + 1)) {
    evil.write("../evil.js", at);
  }
  await assert.rejects(readArchive(evil), /unsafe/);
});

test("secret files and key formats are recognised", () => {
  assert.equal(skipReason("config/.env.production"), "may hold secrets");
  assert.equal(skipReason("certs/server.pem"), "may hold secrets");
  assert.equal(skipReason("src/keys.js"), null);
  assert.equal(redactSecrets("mongodb+srv://bob:hunter2@cluster.example/db"), "mongodb+srv://[REDACTED]@cluster.example/db");
  assert.equal(redactSecrets("postgres://${USER}:${PASS}@host"), "postgres://${USER}:${PASS}@host");
});
