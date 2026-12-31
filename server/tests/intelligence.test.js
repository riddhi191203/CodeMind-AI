import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { createServer } from "node:http";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";

// A stand-in for Groq.
const ai = { status: 200, reply: [], requests: [] };
const groqServer = createServer((req, res) => {
  let body = "";
  req.on("data", (chunk) => (body += chunk));
  req.on("end", () => {
    ai.requests.push(JSON.parse(body));
    if (ai.status !== 200) {
      res.writeHead(ai.status, { "content-type": "application/json", "retry-after-ms": "1" });
      return res.end("{}");
    }
    res.writeHead(200, { "content-type": "text/event-stream" });
    for (const content of ai.reply) res.write(`data: ${JSON.stringify({ choices: [{ delta: { content } }] })}\n\n`);
    res.end("data: [DONE]\n\n");
  });
});
await new Promise((resolve) => groqServer.listen(0, resolve));

Object.assign(process.env, {
  LOG_LEVEL: "silent",
  JWT_SECRET: "test-secret",
  ENABLE_PROJECTS: "true",
  BREVO_API_KEY: "",
  GROQ_API_KEY: "test-key",
  GROQ_BASE_URL: `http://127.0.0.1:${groqServer.address().port}`,
  DAILY_AI_PER_USER: "100",
});

const { default: app } = await import("../app.js");
const { default: User } = await import("../models/User.js");
const { default: CodeChunk } = await import("../modules/index/CodeChunk.js");
const { default: ProjectFile } = await import("../modules/projects/ProjectFile.js");
const { default: Project } = await import("../modules/projects/Project.js");
const { default: Conversation } = await import("../modules/ai/Conversation.js");
const { indexProject } = await import("../modules/index/indexer.js");
const { analyzeSource } = await import("../modules/index/parse.js");
const { resolveImports } = await import("../modules/index/resolve.js");
const { searchChunks } = await import("../modules/index/search.js");
const { buildContext } = await import("../modules/ai/context.js");
const { checkCitations, citationStream, normalizeCitations } = await import("../modules/ai/citations.js");
const { removeProject } = await import("../modules/projects/remove.js");

// The known codebase the question set is about: this server's own source.
const root = fileURLToPath(new URL("..", import.meta.url));
const sourceFiles = () =>
  ["app.js", "server.js", "package.json"].concat(
    ["controllers", "middleware", "models", "routes", "services", "utils", "config"].flatMap((folder) =>
      readdirSync(`${root}/${folder}`).map((name) => `${folder}/${name}`)
    )
  );

let mongo;
let server;
let base;
let owner;
let project;

before(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  base = `http://127.0.0.1:${server.address().port}`;

  const user = await User.create({ name: "o", email: "o@example.com", password: "x" });
  owner = { user, token: jwt.sign({ id: user._id, tv: 0 }, "test-secret") };
  project = await Project.create({ user: user._id, name: "server", indexStatus: "ready" });
  await ProjectFile.create(
    sourceFiles().map((path) => ({
      project: project._id,
      path,
      language: path.endsWith(".json") ? "json" : "javascript",
      content: readFileSync(`${root}/${path}`, "utf8").replace(/\r\n/g, "\n"),
    }))
  );
  await indexProject(project._id);
});

after(async () => {
  server.close();
  groqServer.close();
  await mongoose.disconnect();
  await mongo.stop();
});

const call = async (method, path, { token = owner.token, body } = {}) => {
  const response = await fetch(base + path, {
    method,
    headers: { ...(body && { "content-type": "application/json" }), ...(token && { authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  });
  const text = await response.text();
  if (response.headers.get("content-type")?.includes("ndjson")) {
    return { status: response.status, events: text.trim().split("\n").map((line) => JSON.parse(line)) };
  }
  return { status: response.status, body: JSON.parse(text) };
};

const ask = (body, options) => call("POST", `/api/projects/${project._id}/ask`, { body, ...options });

test("finds symbols, routes and imports in each kind of file", async () => {
  const js = await analyzeSource(
    "a.js",
    "javascript",
    'import x from "./x.js";\nconst y = require("y");\nexport const run = async () => {};\nclass A {\n  go() {}\n}\nrouter.post("/login", run);\n'
  );
  assert.deepEqual(js.symbols.map((s) => `${s.kind} ${s.name}`), ["function run", "class A", "method go", "route POST /login"]);
  assert.deepEqual(js.specifiers.sort(), ["./x.js", "y"]);

  const tsx = await analyzeSource("b.tsx", "typescript", "interface P { a: string }\nexport function View(p: P) { return <div>{p.a}</div>; }\n");
  assert.deepEqual(tsx.symbols.map((s) => s.name), ["P", "View"]);

  const py = await analyzeSource("c.py", "python", "from . import cart\nfrom .util import total\nimport os\n\n@cached\ndef f():\n    pass\n");
  assert.deepEqual(py.symbols, [{ name: "f", kind: "function", startLine: 5, endLine: 7 }]);
  assert.ok(py.specifiers.includes(".cart") && py.specifiers.includes("os"));

  const java = await analyzeSource("D.java", "java", "class D {\n  void run() {}\n}\n");
  assert.deepEqual(java.symbols.map((s) => s.name), ["D", "run"]);

  assert.deepEqual(await analyzeSource("e.css", "css", "a{}"), { symbols: [], specifiers: [] });
});

test("links imports to files", () => {
  const paths = new Set(["src/a.ts", "src/lib/index.js", "src/b.ts", "pkg/m.py", "pkg/sub/__init__.py"]);

  assert.deepEqual(resolveImports("src/a.ts", "typescript", ["./b.js", "./lib", "react", "./gone", "@/b"], paths), ["src/b.ts", "src/lib/index.js"]);
  assert.deepEqual(resolveImports("pkg/x.py", "python", [".m", "pkg.sub", "os"], paths), ["pkg/m.py", "pkg/sub/__init__.py"]);
});

// The acceptance check for this phase: each question must reach the right file.
const QUESTIONS = [
  ["How are passwords reset?", "controllers/authController.js"],
  ["Where is the rate limit for AI requests defined?", "middleware/rateLimiters.js"],
  ["How does the protect middleware check the JWT token?", "middleware/authMiddleware.js"],
  ["How is code executed with JDoodle?", "controllers/editorController.js"],
  ["How is the reset email sent through Brevo?", "utils/email.js"],
  ["What fields does the review model store?", "models/Review.js"],
  ["How is a public share link created?", "controllers/reviewController.js"],
  ["What makes a password strong enough?", "utils/password.js"],
  ["How is the database connection opened?", "config/db.js"],
  ["How are daily usage limits counted?", "utils/usage.js"],
  ["Which quality score statistics does the dashboard get?", "utils/stats.js"],
  ["Where is the POST /login route handled?", "routes/authRoutes.js"],
];

for (const [question, expected] of QUESTIONS) {
  test(`retrieves ${expected} for: ${question}`, async () => {
    const { sources } = await buildContext(project._id, question);
    assert.ok(sources.some((source) => source.path === expected), sources.map((source) => source.path).join(", "));
  });
}

test("sources stay within budget and carry their real line numbers", async () => {
  const { sources } = await buildContext(project._id, "How does the AI service build the prompt?");

  assert.ok(sources.reduce((sum, source) => sum + source.text.length, 0) <= 12000);
  for (const source of sources) {
    const lines = readFileSync(`${root}/${source.path}`, "utf8").replace(/\r\n/g, "\n").split("\n");
    assert.equal(lines.slice(source.startLine - 1, source.endLine).join("\n").slice(0, 4000), source.text, source.path);
  }
});

test("search splits identifiers and finds nothing for nonsense", async () => {
  const results = await searchChunks(project._id, "send password reset email");
  assert.equal(results[0].path, "utils/email.js");
  assert.deepEqual(await searchChunks(project._id, "zzqqxx"), []);
});

test("citations and file names are checked against what exists", () => {
  const sources = [{ id: "S1", path: "a.js", startLine: 10, endLine: 30 }];
  const checked = checkCitations(
    "Uses `a.js` [S1:12-14], also [S1] and [S9], [S1:99] and `lib/ghost.js` with Node.js.",
    sources,
    ["src/a.js"]
  );

  assert.deepEqual(checked.citations.map((c) => `${c.startLine}-${c.endLine}`), ["12-14", "10-30"]);
  assert.deepEqual(checked.unverified, ["S9", "S1:99"]);
  assert.deepEqual(checked.missingFiles, ["lib/ghost.js"]);
});

test("the model's own citation style is translated", () => {
  // As returned by openai/gpt-oss-120b, non-breaking hyphens included.
  assert.equal(normalizeCitations("a【S6】 b【S5†L197-L199】 c【S2†lines 22\u201125】"), "a[S6] b[S5:197-199] c[S2:22-25]");
  assert.equal(normalizeCitations("Japanese 【見出し】 stays"), "Japanese 【見出し】 stays");

  const stream = citationStream();
  const out = ["x 【S5†", "L197-", "L199】 y 【S", "1】", " 【open"].map((piece) => stream.push(piece)).join("") + stream.flush();
  assert.equal(out, "x [S5:197-199] y [S1] 【open");
});

test("an answer streams with checked citations and is remembered", async () => {
  ai.status = 200;
  ai.reply = ["Tokens are hashed ", "[S1]. See `made/up.js` [S99]."];

  const { status, events } = await ask({ question: "How are passwords reset?" });

  assert.equal(status, 200);
  assert.deepEqual(events.map((event) => event.type), ["sources", "delta", "delta", "done"]);
  const done = events.at(-1);
  assert.equal(done.citations[0].path, events[0].sources[0].path);
  assert.deepEqual(done.unverified, ["S99"]);
  assert.deepEqual(done.missingFiles, ["made/up.js"]);

  // The code goes to the model, and the follow-up carries the earlier turn.
  assert.match(ai.requests.at(-1).messages.at(-1).content, /\[S1\] /);
  await ask({ question: "And how long is the link valid?", conversationId: done.conversationId });
  assert.equal(ai.requests.at(-1).messages.length, 4);

  const saved = await call("GET", `/api/projects/${project._id}/conversations/${done.conversationId}`);
  assert.equal(saved.body.conversation.messages.length, 4);
});

test("a failed answer saves nothing", async () => {
  const count = await Conversation.countDocuments();
  ai.status = 429;

  const result = await ask({ question: "How are passwords reset?" });
  ai.status = 200;

  assert.equal(result.status, 429);
  assert.equal(await Conversation.countDocuments(), count);
});

test("questions are validated, and only the owner can ask or read", async () => {
  const user = await User.create({ name: "i", email: "i@example.com", password: "x" });
  const token = jwt.sign({ id: user._id, tv: 0 }, "test-secret");
  const sent = ai.requests.length;

  assert.equal((await ask({ question: " " })).status, 400);
  assert.equal((await ask({ question: "x".repeat(2001) })).status, 400);
  assert.equal((await ask({ question: "hi", conversationId: "nope" })).status, 404);
  assert.equal((await ask({ question: "hi" }, { token })).status, 404);
  assert.equal((await call("GET", `/api/projects/${project._id}/search?q=password`, { token })).status, 404);
  assert.equal((await call("GET", `/api/projects/${project._id}/conversations`, { token })).status, 404);
  assert.equal(ai.requests.length, sent);
});

test("a file lists its symbols and what imports it", async () => {
  const result = await call("GET", `/api/projects/${project._id}/file?path=middleware/validate.js`);

  assert.ok(result.body.file.symbols.some((symbol) => symbol.name === "reject"));
  assert.ok(result.body.file.importedBy.includes("controllers/reviewController.js"));
});

test("deleting a project removes its index and conversations", async () => {
  await removeProject(project._id);

  assert.equal(await CodeChunk.countDocuments({ project: project._id }), 0);
  assert.equal(await Conversation.countDocuments({ project: project._id }), 0);
});
