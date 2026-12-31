import assert from "node:assert/strict";
import { createServer } from "node:http";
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
  DAILY_AI_PER_USER: "1",
});

const { default: app } = await import("../app.js");
const { default: User } = await import("../models/User.js");
const { default: Project } = await import("../modules/projects/Project.js");
const { default: ProjectFile } = await import("../modules/projects/ProjectFile.js");
const { default: Document } = await import("../modules/docs/Document.js");
const { indexProject } = await import("../modules/index/indexer.js");
const { removeProject } = await import("../modules/projects/remove.js");

const FILES = {
  "package.json": '{"name":"shop","scripts":{"dev":"node src/app.js"},"dependencies":{"express":"5"}}',
  "src/app.js": 'import express from "express";\nimport cartRoutes from "./routes/cart.js";\nconst app = express();\napp.use("/api/cart", cartRoutes);\napp.get("/health", (req, res) => res.send(process.env.APP_NAME));\n',
  "src/routes/cart.js": 'import express from "express";\nimport { total } from "../cart.js";\nconst router = express.Router();\nrouter.get("/", (req, res) => res.json(total([])));\nrouter.post("/items/:id", (req, res) => res.end());\nexport default router;\n',
  "src/cart.js": "export function total(items) {\n  return items.length;\n}\n",
  "web/api.js": 'import api from "./client";\nexport const load = () => api.get("/api/cart", { params: 1 });\n',
};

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
  for (const [path, content] of Object.entries(FILES)) {
    await ProjectFile.create({ project: project._id, path, content, hash: `${path}-1`, language: path.endsWith(".json") ? "json" : "javascript" });
  }
  await indexProject(project._id);
});

after(async () => {
  server.close();
  groq.close();
  await mongoose.disconnect();
  await mongo.stop();
});

const call = async (method, path, body, auth = token) => {
  const response = await fetch(`${base}/api/projects/${project._id}/docs${path}`, {
    method,
    headers: { "content-type": "application/json", authorization: `Bearer ${auth}` },
    body: body && JSON.stringify(body),
  });
  return { status: response.status, body: await response.json() };
};

test("the route list and code reference come from the code, without the AI", async () => {
  const api = (await call("POST", "/api")).body.document.content;
  assert.match(api, /\| GET \| `\/api\/cart` \| `src\/routes\/cart.js:4` \|/);
  assert.match(api, /\| POST \| `\/api\/cart\/items\/:id` \|/);
  assert.match(api, /\| GET \| `\/health` \|/);
  // The browser's request to /api/cart is not a route.
  assert.ok(!api.includes("web/api.js"));

  const reference = (await call("POST", "/reference")).body.document.content;
  assert.match(reference, /\*\*total\*\* \(function, line 1\): `export function total\(items\)`/);
  assert.equal(ai.requests.length, 0);
});

test("invented names in AI writing are marked, and only AI writing counts against the limit", async () => {
  ai.reply = "# Shop\n\nRun `npm run dev`, not `npm run deploy`. `total()` in `src/cart.js` reads `APP_NAME`; `applyDiscount` and `src/pay.js` are used.\n\n```sh\ncurl `whatever`\n```";
  const { status, body } = await call("POST", "/overview");
  assert.equal(status, 200);
  assert.deepEqual(body.document.unconfirmed, ["npm run deploy", "applyDiscount", "src/pay.js"]);
  assert.match(body.document.content, /`applyDiscount` \*\(not found in the code\)\*/);
  assert.match(body.document.content, /`total\(\)` in `src\/cart.js` reads/);

  const sent = JSON.stringify(ai.requests[0]);
  assert.ok(sent.includes("APP_NAME") && sent.includes("GET /api/cart"));

  assert.equal((await call("POST", "/onboarding")).status, 429);
  assert.equal((await call("POST", "/api")).status, 200);
});

test("patterns, route paths and members are not mistaken for inventions", async () => {
  const { checkNames } = await import("../modules/docs/check.js");
  const files = await ProjectFile.find({ project: project._id }).lean();
  const real = "`src/routes/*.js` `/api/cart` `/api/cart/*` `GET /health` `process.env.*` `src/routes/<name>.js` `cart.total` `/api/cart/items/{id}` `src/routes/…` `APP_NAME=shop`";
  const invented = "`src/models/*.js` `/api/orders` `POST /api/pay` `cart.refund`";
  assert.deepEqual(checkNames(real, files).unconfirmed, []);
  assert.deepEqual(checkNames(invented, files).unconfirmed, ["src/models/*.js", "/api/orders", "POST /api/pay", "cart.refund"]);
});

test("a document can be edited, and says which files changed since", async () => {
  const saved = await call("PUT", "/overview", { content: "# Mine" });
  assert.deepEqual([saved.body.document.content, saved.body.document.edited, saved.body.document.changedCount], ["# Mine", true, 0]);

  await ProjectFile.updateOne({ project: project._id, path: "src/cart.js" }, { hash: "new" });
  await ProjectFile.deleteOne({ project: project._id, path: "web/api.js" });
  const after = (await call("GET", "/overview")).body.document;
  assert.deepEqual(after.changedFiles, ["src/cart.js", "web/api.js"]);

  const list = (await call("GET", "")).body.documents;
  assert.deepEqual(list.map((item) => [item.kind, item.written]), [["overview", true], ["onboarding", false], ["api", true], ["reference", true]]);
});

test("unknown kinds and strangers get nothing, and deleting the project removes documents", async () => {
  assert.equal((await call("POST", "/constructor")).status, 404);
  const stranger = await User.create({ name: "s", email: "s@example.com", password: "x" });
  assert.equal((await call("GET", "/overview", undefined, jwt.sign({ id: stranger._id, tv: 0 }, "test-secret"))).status, 404);

  await removeProject(project._id);
  assert.equal(await Document.countDocuments(), 0);
});
