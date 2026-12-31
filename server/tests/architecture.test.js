import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";

Object.assign(process.env, {
  LOG_LEVEL: "silent",
  JWT_SECRET: "test-secret",
  ENABLE_PROJECTS: "true",
  BREVO_API_KEY: "",
  // Never called, but the app needs a value to start.
  GROQ_API_KEY: "test-key",
});

const { default: app } = await import("../app.js");
const { default: User } = await import("../models/User.js");
const { default: Project } = await import("../modules/projects/Project.js");
const { default: ProjectFile } = await import("../modules/projects/ProjectFile.js");
const { indexProject } = await import("../modules/index/indexer.js");
const { resolveImports } = await import("../modules/index/resolve.js");
const { analyzeArchitecture, stronglyConnected } = await import("../modules/architecture/graph.js");

// Two known loops (one of two files, one of three), and code that only looks
// like it might be one.
const FIXTURE = {
  "src/orders/order.js": 'import { total } from "../billing/invoice";\nexport const order = 1;\n',
  "src/billing/invoice.js": 'import { order } from "../orders/order";\nimport { money } from "../shared/money";\n',
  "src/users/user.js": 'const session = require("./session");\n',
  "src/users/session.js": 'export * from "./token";\n',
  "src/users/token.js": 'const load = () => import("./user");\n',
  "src/shared/money.js": "export const money = 1;\n",
  "src/app.js": 'import "./orders/order";\nimport "./users/user";\nimport "react";\n',
};

let mongo, server, base;

before(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
  server = app.listen(0);
  base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  server.close();
  await mongoose.disconnect();
  await mongo.stop();
});

const newUser = async (name) => {
  const user = await User.create({ name, email: `${name}@example.com`, password: "x" });
  return { user, token: jwt.sign({ id: user._id }, process.env.JWT_SECRET) };
};

const get = async (path, token) => {
  const response = await fetch(base + path, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
  return { status: response.status, body: await response.json() };
};

test("known cycles in a fixture project are reported, to its owner only", async () => {
  const owner = await newUser("architect");
  const project = await Project.create({ user: owner.user._id, name: "shop" });
  await ProjectFile.insertMany(
    Object.entries(FIXTURE).map(([path, content]) => ({ project: project._id, path, content, language: "javascript" }))
  );
  await indexProject(project._id);

  const url = `/api/projects/${project._id}/architecture`;
  const { status, body } = await get(url, owner.token);
  const { architecture } = body;

  assert.equal(status, 200);
  assert.deepEqual(
    architecture.cycles.map((cycle) => cycle.files),
    [
      ["src/billing/invoice.js", "src/orders/order.js"],
      ["src/users/session.js", "src/users/token.js", "src/users/user.js"],
    ]
  );
  assert.deepEqual(architecture.cycles[1].loop, ["src/users/session.js", "src/users/token.js", "src/users/user.js"]);
  assert.deepEqual(architecture.stats, { files: 7, analyzed: 7, links: 8, cycles: 2 });
  assert.equal(architecture.mostUsed[0].usedBy, 2);

  // Grouped by folder: orders and billing depend on each other.
  const circular = architecture.folders.edges.filter((edge) => edge.inCycle).map((edge) => `${edge.from}>${edge.to}`);
  assert.deepEqual(circular.sort(), ["src/billing>src/orders", "src/orders>src/billing"]);
  const layer = Object.fromEntries(architecture.folders.nodes.map((node) => [node.name, node.layer]));
  assert.ok(layer.src < layer["src/orders"] && layer["src/orders"] < layer["src/shared"]);

  const shallow = await get(`${url}?depth=1`, owner.token);
  assert.deepEqual(shallow.body.architecture.folders.nodes.map((node) => node.name), ["src"]);

  const stranger = await newUser("stranger");
  assert.equal((await get(url, stranger.token)).status, 404);
  assert.equal((await get(url)).status, 401);
});

test("a long chain of imports is followed without overflowing", () => {
  const size = 20000;
  const next = (node) => [(node + 1) % size];
  const groups = stronglyConnected([...Array(size).keys()], next);

  assert.equal(groups.length, 1);
  assert.equal(groups[0].length, size);
});

test("the diagram opens at a folder level that has arrows", () => {
  const link = (path, ...imports) => ({ path, language: "javascript", imports });
  const result = analyzeArchitecture([
    link("web/pages/a.js", "web/api/b.js"),
    link("web/api/b.js"),
    link("api/routes/c.js", "api/models/d.js"),
    link("api/models/d.js"),
    link("docs/e.js"),
    link("tools/f.js"),
  ]);
  // One level gives four folders, but no arrows between them.
  assert.equal(result.depth, 2);
});

test("an empty project has an empty architecture", () => {
  const result = analyzeArchitecture([]);
  assert.deepEqual([result.stats.files, result.cycles, result.folders.nodes], [0, [], []]);
});

test("importing a Python sibling is not counted as importing its package", () => {
  const paths = new Set(["pkg/__init__.py", "pkg/auth.py", "pkg/db.py"]);
  assert.deepEqual(resolveImports("pkg/auth.py", "python", [".", ".db"], paths), ["pkg/db.py"]);
  // A name that isn't a file does come from the package.
  assert.deepEqual(resolveImports("pkg/auth.py", "python", [".", ".VERSION"], paths), ["pkg/__init__.py"]);
});
