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
  DAILY_AI_PER_USER: "100",
});

const { default: app } = await import("../app.js");
const { default: User } = await import("../models/User.js");
const { default: Project } = await import("../modules/projects/Project.js");
const { default: ProjectFile } = await import("../modules/projects/ProjectFile.js");
const { default: TestDraft } = await import("../modules/tests/TestDraft.js");
const { indexProject } = await import("../modules/index/indexer.js");
const { planFor } = await import("../modules/tests/stack.js");
const { removeProject } = await import("../modules/projects/remove.js");

const FILES = {
  "server/package.json": '{"type":"module","scripts":{"test":"node --test tests/"}}',
  "server/utils/cart.js": "export const total = (items) => items.length;\nexport function empty() {\n  return [];\n}\n",
  "server/utils/big.js": `export function one() {\n${"  // filler line to make this long\n".repeat(300)}  return 1;\n}\nexport function two() {\n  return 2;\n}\n`,
  "server/tests/units.test.js": 'import { test } from "node:test";\ntest("x", () => {});\n',
  "web/package.json": '{"devDependencies":{"vitest":"1"}}',
  "web/src/price.ts": "export const price = 1;\nexport function format(value: number) {\n  return `${value}`;\n}\n",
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
    const language = path.endsWith(".json") ? "json" : path.endsWith(".ts") ? "typescript" : "javascript";
    await ProjectFile.create({ project: project._id, path, content, language, hash: "1" });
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
  const response = await fetch(`${base}/api/projects/${project._id}/tests${path}`, {
    method,
    headers: { "content-type": "application/json", authorization: `Bearer ${auth}` },
    body: body && JSON.stringify(body),
  });
  return { status: response.status, body: await response.json() };
};

const info = async (path) => (await call("GET", `/file?path=${encodeURIComponent(path)}`)).body.target;

test("each package's framework and test folder are followed", async () => {
  const server_ = await info("server/utils/cart.js");
  assert.deepEqual([server_.framework, server_.frameworkFound, server_.testPath], ["node:test", true, "server/tests/cart.test.js"]);
  const web = await info("web/src/price.ts");
  assert.deepEqual([web.framework, web.testPath], ["Vitest", "web/src/price.test.ts"]);

  const file = (path, language, content = "") => ({ path, language, content });
  const python = [file("app/cart.py", "python"), file("requirements.txt", "plaintext", "pytest==8")];
  assert.deepEqual(planFor(python[0], python).testPath, "tests/test_cart.py");
  assert.equal(planFor(python[0], python).framework, "pytest");
  const java = [file("src/main/java/a/Cart.java", "java")];
  assert.equal(planFor(java[0], java).testPath, "src/test/java/a/CartTest.java");

  const list = (await call("GET", "")).body.files.map((item) => item.path);
  assert.deepEqual(list, ["server/utils/big.js", "server/utils/cart.js", "web/src/price.ts"]);
});

test("written tests are checked against the file, and labelled as never run", async () => {
  ai.reply = '```js\nimport { test } from "node:test";\nimport assert from "node:assert/strict";\nimport { total } from "../utils/cart.js";\n\ntest("counts", () => assert.equal(total([1]), 1));\n```\n- Covers total.';
  const good = await call("POST", "", { path: "server/utils/cart.js" });
  assert.equal(good.status, 200);
  assert.ok(good.body.draft.checks.every((item) => item.ok));
  assert.equal(good.body.draft.notes, "- Covers total.");
  assert.ok(!("passed" in good.body.draft));

  const sent = ai.requests.at(-1).messages[1].content;
  assert.match(sent, /IMPORT IT AS: "..\/utils\/cart.js"/);
  assert.match(sent, /EXAMPLE TEST FROM THIS PROJECT \(server\/tests\/units.test.js\)/);

  ai.reply = '```js\nimport { discount } from "../utils/cart.js";\nimport x from "../utils/gone.js";\nimport chai from "chai";\ntest(("broken");\n```';
  const bad = (await call("POST", "", { path: "server/utils/cart.js" })).body.draft.checks;
  const problems = bad.filter((item) => item.ok === false).map((item) => item.text).join(" | ");
  assert.match(problems, /syntax errors/);
  assert.match(problems, /gone\.js/);
  assert.match(problems, /does not export: discount/);
  assert.match(problems, /chai/);

  await ProjectFile.updateOne({ project: project._id, path: "server/utils/cart.js" }, { hash: "2" });
  assert.equal((await call("GET", "/file?path=server/utils/cart.js")).body.draft.outOfDate, true);
});

test("a long file needs functions chosen, and only those are sent", async () => {
  assert.equal((await info("server/utils/big.js")).needsChoice, true);
  assert.equal((await call("POST", "", { path: "server/utils/big.js" })).status, 400);

  ai.reply = '```js\nimport { two } from "../utils/big.js";\n```';
  assert.equal((await call("POST", "", { path: "server/utils/big.js", functions: ["two"] })).status, 200);
  const sent = ai.requests.at(-1).messages[1].content;
  assert.ok(sent.includes("function two") && !sent.includes("filler line"));
});

test("no code in the reply is an error, and strangers see nothing", async () => {
  ai.reply = "You should write some tests.";
  assert.equal((await call("POST", "", { path: "server/utils/cart.js" })).status, 502);
  assert.equal((await call("POST", "", { path: "server/tests/units.test.js" })).status, 404);

  const stranger = await User.create({ name: "s", email: "s@example.com", password: "x" });
  assert.equal((await call("GET", "", undefined, jwt.sign({ id: stranger._id, tv: 0 }, "test-secret"))).status, 404);

  await removeProject(project._id);
  assert.equal(await TestDraft.countDocuments(), 0);
});
