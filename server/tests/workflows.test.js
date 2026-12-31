import assert from "node:assert/strict";
import { createServer } from "node:http";
import { after, before, mock, test } from "node:test";
import axios from "axios";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";

// A stand-in for Groq, so these tests use no quota and no network.
const ai = { status: 200, reply: "", requests: [] };

const groqServer = createServer((req, res) => {
  let body = "";
  req.on("data", (chunk) => (body += chunk));
  req.on("end", () => {
    const request = JSON.parse(body);
    ai.requests.push(request);

    if (ai.status !== 200) {
      res.writeHead(ai.status, { "content-type": "application/json", "retry-after-ms": "1" });
      return res.end(JSON.stringify({ error: { message: "provider detail" } }));
    }

    if (request.stream) {
      res.writeHead(200, { "content-type": "text/event-stream" });
      for (const content of ["Hel", "lo"]) {
        res.write(`data: ${JSON.stringify({ choices: [{ delta: { content } }] })}\n\n`);
      }
      return res.end("data: [DONE]\n\n");
    }

    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ choices: [{ message: { content: ai.reply } }] }));
  });
});

await new Promise((resolve) => groqServer.listen(0, resolve));

// Assigned, not defaulted: real keys from .env must never be used here.
Object.assign(process.env, {
  LOG_LEVEL: "silent",
  JWT_SECRET: "test-secret",
  GROQ_API_KEY: "test-key",
  GROQ_BASE_URL: `http://127.0.0.1:${groqServer.address().port}`,
  CLIENT_URL: "http://client.test",
  JDOODLE_CLIENT_ID: "id",
  JDOODLE_CLIENT_SECRET: "secret",
  BREVO_API_KEY: "key",
  EMAIL_FROM: "from@example.com",
});

const { default: app } = await import("../app.js");
const { default: Review } = await import("../models/Review.js");
const { default: User } = await import("../models/User.js");
const { cleanMarkdown } = await import("../services/aiService.js");
const { safeUrl } = await import("../middleware/requestLogger.js");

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
  groqServer.close();
  await mongoose.disconnect();
  await mongo.stop();
});

const call = async (method, path, { token, body } = {}) => {
  const response = await fetch(base + path, {
    method,
    headers: {
      ...(body && { "content-type": "application/json" }),
      ...(token && { authorization: `Bearer ${token}` }),
    },
    body: body && JSON.stringify(body),
  });
  const text = await response.text();
  let parsed = text;
  try {
    parsed = JSON.parse(text);
  } catch {
    // Streams and downloads are plain text.
  }
  return { status: response.status, body: parsed, headers: response.headers };
};

// Made directly, to stay clear of the sign-up rate limit.
const newUser = async (name) => {
  const user = await User.create({ name, email: `${name}@example.com`, password: "unused" });
  return { user, token: jwt.sign({ id: user._id, tv: 0 }, "test-secret") };
};

test("a review is generated and saved", async () => {
  const { user, token } = await newUser("review");
  ai.status = 200;
  ai.reply = '## Verdict\nFine.\n\n```json\n{ "qualityScore": 88, "summary": "ok" }\n```';

  const result = await call("POST", "/api/review/analyze", { token, body: { code: "let a = 1;" } });

  assert.equal(result.status, 200);
  assert.equal(result.body.report.qualityScore, 88);
  assert.equal(result.body.review, "## Verdict\nFine.");
  assert.equal(await Review.countDocuments({ user: user._id }), 1);
});

test("long code is rejected whole, never cut", async () => {
  const { token } = await newUser("long");
  const sent = ai.requests.length;

  for (const path of ["analyze", "refactor", "error-solver", "complexity"]) {
    const result = await call("POST", `/api/review/${path}`, { token, body: { code: "x".repeat(14001) } });
    assert.equal(result.status, 400, path);
    assert.match(result.body.message, /14000 characters/);
  }

  assert.equal(ai.requests.length, sent);
});

test("oversized or mistyped fields are rejected before the AI is called", async () => {
  const { token } = await newUser("fields");
  const sent = ai.requests.length;
  const cases = [
    ["/api/review/error-solver", { code: "x", stackTrace: "y".repeat(8001) }],
    ["/api/review/analyze", { code: "x", language: ["js"] }],
    ["/api/review/analyze", { code: 5 }],
    ["/api/editor/run", { code: "x".repeat(50001), language: "python" }],
    ["/api/chat", { message: { nested: true } }],
  ];

  for (const [path, body] of cases) {
    assert.equal((await call("POST", path, { token, body })).status, 400, path);
  }

  assert.equal(ai.requests.length, sent);
});

test("requests without a body get a 400, not a crash", async () => {
  const { token } = await newUser("nobody");

  for (const path of ["/api/review/analyze", "/api/review/translate", "/api/review/compare", "/api/chat", "/api/editor/run"]) {
    assert.equal((await call("POST", path, { token })).status, 400, path);
  }
  assert.equal((await call("POST", "/api/auth/login")).status, 400);
});

test("AI failures say whether waiting will help", async () => {
  const { token } = await newUser("failures");
  const send = () => call("POST", "/api/review/analyze", { token, body: { code: "x" } });

  ai.status = 429;
  const limited = await send();
  ai.status = 500;
  const broken = await send();
  ai.status = 200;

  assert.deepEqual([limited.status, broken.status], [429, 502]);
  assert.doesNotMatch(JSON.stringify([limited.body, broken.body]), /provider detail/);
});

test("chat streams the reply", async () => {
  const { token } = await newUser("chat");
  const result = await call("POST", "/api/chat", { token, body: { messages: [{ role: "user", content: "Hi" }] } });

  assert.equal(result.status, 200);
  assert.equal(result.body, "Hello");
});

test("a translation is returned and saved", async () => {
  const { token } = await newUser("translator");
  ai.reply = "```go\nfmt.Println(1)\n```\n\n- check output";

  const result = await call("POST", "/api/review/translate", {
    token,
    body: { code: "print(1)", language: "python", targetLanguage: "go" },
  });

  assert.equal(result.status, 200);
  assert.equal(result.body.translatedCode, "fmt.Println(1)");
});

test("code runs through the execution service, and its quota error is passed on", async () => {
  const { token } = await newUser("runner");
  const post = mock.method(axios, "post", async () => ({ data: { output: "hi", memory: "1", cpuTime: "0" } }));
  const run = () => call("POST", "/api/editor/run", { token, body: { code: "print('hi')", language: "python" } });

  const ok = await run();
  const sent = post.mock.calls[0].arguments[1];
  post.mock.mockImplementation(async () => {
    throw Object.assign(new Error("limit"), { response: { status: 429 } });
  });
  const limited = await run();
  post.mock.restore();

  assert.equal(ok.body.output, "hi");
  assert.deepEqual([sent.language, sent.versionIndex], ["python3", "6"]);
  assert.equal(limited.status, 429);
});

test("history pages through every report once, and searches on the server", async () => {
  const { user, token } = await newUser("history");
  const sameTime = new Date("2026-01-01");
  await Review.create(
    ["fix", "bugfix", "review", "review", "review"].map((mode, index) => ({
      user: user._id,
      mode,
      language: "python",
      code: `needle_${index}`,
      // Equal timestamps must not lose or repeat a row between pages.
      createdAt: index < 3 ? sameTime : new Date(2026, 1, index),
    }))
  );

  const everything = await call("GET", "/api/review/history", { token });
  assert.equal(everything.body.reviews.length, 5);
  assert.equal(everything.body.nextCursor, null);

  const seen = [];
  let cursor = "";
  do {
    const page = await call("GET", `/api/review/history?limit=2${cursor && `&cursor=${encodeURIComponent(cursor)}`}`, { token });
    seen.push(...page.body.reviews.map((item) => item._id));
    cursor = page.body.nextCursor;
  } while (cursor);
  assert.equal(new Set(seen).size, 5);
  assert.equal(seen.length, 5);

  const search = await call("GET", "/api/review/history?search=needle_2", { token });
  assert.equal(search.body.count, 1);
  const fixes = await call("GET", "/api/review/history?mode=bugfix", { token });
  assert.equal(fixes.body.count, 2);

  for (const bad of ["limit=0", "limit=999", "cursor=nonsense", "search=a&search=b"]) {
    assert.equal((await call("GET", `/api/review/history?${bad}`, { token })).status, 400, bad);
  }
});

test("compare handles bad ids and keeps a score of zero", async () => {
  const { user, token } = await newUser("compare");
  const [a, b] = await Review.create([
    { user: user._id, code: "a", report: { qualityScore: 0 } },
    { user: user._id, code: "b", report: { qualityScore: 40 } },
  ]);

  const bad = await call("POST", "/api/review/compare", { token, body: { baseId: "nope", targetId: b.id } });
  const good = await call("POST", "/api/review/compare", { token, body: { baseId: a.id, targetId: b.id } });

  assert.equal(bad.status, 400);
  assert.equal(good.body.comparison.base.qualityScore, 0);
  assert.equal(good.body.comparison.scoreDelta, 40);
});

test("a report downloads as markdown", async () => {
  const { user, token } = await newUser("download");
  const saved = await Review.create({ user: user._id, language: "go", mode: "review", code: "package main", review: "Good" });

  const result = await call("GET", `/api/review/${saved.id}/download`, { token });

  assert.match(result.headers.get("content-disposition"), /attachment/);
  assert.match(result.body, /package main/);
});

test("a password is reset with the emailed link, once", async () => {
  await newUser("reset");
  const realFetch = globalThis.fetch;
  let email;
  const fake = mock.method(globalThis, "fetch", async (url, options) => {
    if (!String(url).startsWith("https://api.brevo.com")) return realFetch(url, options);
    email = JSON.parse(options.body);
    return new Response("{}", { status: 201 });
  });

  const asked = await call("POST", "/api/auth/forgot-password", { body: { email: "reset@example.com" } });
  const unknown = await call("POST", "/api/auth/forgot-password", { body: { email: "ghost@example.com" } });
  fake.mock.restore();

  assert.deepEqual(asked.body, unknown.body);
  const token = email.textContent.match(/reset-password\/([a-f0-9]+)/)[1];
  const reset = () => call("PUT", `/api/auth/reset-password/${token}`, { body: { password: "Br4nd!new" } });

  assert.equal((await reset()).status, 200);
  assert.equal((await reset()).status, 400);
  const login = await call("POST", "/api/auth/login", { body: { email: "reset@example.com", password: "Br4nd!new" } });
  assert.equal(login.status, 200);
});

test("report cleanup keeps ordinary sentences", () => {
  const text = "Both calls run the same code path. See above the loop.";

  assert.equal(cleanMarkdown(text), text);
  assert.equal(cleanMarkdown("## Fix\n(See above)\nDone."), "## Fix\n\nDone.");
});

test("secrets in URLs are not logged, and health reports the database", async () => {
  assert.equal(safeUrl("/api/auth/reset-password/abc123"), "/api/auth/reset-password/[redacted]");
  assert.equal(safeUrl("/api/review/shared/abc?x=1"), "/api/review/shared/[redacted]");

  const health = await call("GET", "/health");
  assert.equal(health.status, 200);
  assert.match(health.headers.get("x-request-id"), /^[0-9a-f-]{36}$/);
});
