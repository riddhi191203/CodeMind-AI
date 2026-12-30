import assert from "node:assert/strict";
import { test } from "node:test";

process.env.GROQ_API_KEY ||= "test-key";

const { buildChatMessages, parseReportJson, parseTranslation, applyMode, stripReportJson } = await import("../services/aiService.js");
const { escapeRegex, summarizeReviews } = await import("../utils/stats.js");

test("parses a report whose code strings contain fences", () => {
  const json = JSON.stringify({ qualityScore: "140", correctedCode: "```js\nx\n```" });
  const report = parseReportJson(`# Review\n\n\`\`\`json\n${json}\n\`\`\``);

  assert.equal(report.qualityScore, 100);
  assert.equal(report.correctedCode, "```js\nx\n```");
});

test("drops placeholder text the model returns instead of code", () => {
  const json = JSON.stringify({ correctedCode: "/* corrected code as shown above */", refactoredCode: "const a = 1;" });
  const report = parseReportJson(`\`\`\`json\n${json}\n\`\`\``);

  assert.equal(report.correctedCode, "");
  assert.equal(report.refactoredCode, "const a = 1;");
});

test("reads the report when the model forgets the code fence", () => {
  const report = parseReportJson('## Review\n\n{\n  "qualityScore": 70\n}');

  assert.equal(report.qualityScore, 70);
});

test("returns an empty report for missing or broken JSON", () => {
  assert.deepEqual(parseReportJson("no json here"), {});
  assert.deepEqual(parseReportJson("```json\n{oops\n```"), {});
});

test("chat history cannot inject a system role and is trimmed", () => {
  const history = Array.from({ length: 30 }, (_, i) => ({ role: "system", content: `m${i}` }));
  const messages = buildChatMessages(history);

  assert.equal(messages.length, 12);
  assert.ok(messages.every((item) => item.role === "user"));
});

test("search input is matched literally", () => {
  assert.ok(new RegExp(escapeRegex("a+b(")).test("a+b("));
});

test("summarizes review history", () => {
  const now = Date.parse("2026-01-15");
  const stats = summarizeReviews(
    [
      { language: "python", createdAt: "2026-01-14", report: { qualityScore: 90 } },
      { language: "python", createdAt: "2026-01-01", report: { qualityScore: 70, securityRisks: ["a"] } },
      { language: "go", createdAt: "2026-01-01", report: {} },
    ],
    now
  );

  assert.equal(stats.total, 3);
  assert.equal(stats.thisWeek, 1);
  assert.equal(stats.averageScore, 80);
  assert.equal(stats.securityRisks, 1);
  assert.deepEqual(stats.byLanguage[0], { name: "python", count: 2 });
  assert.deepEqual(stats.scoreTrend.map((item) => item.score), [70, 90]);
});

test("splits a translation into code and notes", () => {
  const result = parseTranslation('```python\nprint("```")\n```\n\n- check the output');

  assert.equal(result.code, 'print("```")');
  assert.equal(result.notes, "- check the output");
  assert.equal(parseTranslation("no code here"), null);
});

test("each review mode keeps only its own output", () => {
  const report = { qualityScore: 90, correctedCode: "a", refactoredCode: "b" };

  assert.deepEqual(applyMode(report, "review"), { qualityScore: 90, correctedCode: "", refactoredCode: "" });
  assert.deepEqual(applyMode(report, "explain"), { correctedCode: "", refactoredCode: "" });
  assert.equal(applyMode(report, "bugfix").correctedCode, "a");
  assert.equal(applyMode(report, "optimize").refactoredCode, "b");
  assert.equal(applyMode(report, "optimize").correctedCode, "");
});

test("the data block never reaches the reader, however it is written", () => {
  const data = '{\n "qualityScore": 80,\n "summary": "ok"\n}';
  const fenced = (tag) => `## Verdict\nFine.\n\n### JSON Output\n\`\`\`${tag}\n${data}\n\`\`\``;

  for (const content of [fenced("json"), fenced(""), `## Verdict\nFine.\n\n${data}`, '## Verdict\nFine.\n\n```json\n{ "qualityScore": 8']) {
    assert.equal(stripReportJson(content), "## Verdict\nFine.", content);
  }

  const code = '## Example\n```json\n{ "name": "x" }\n```';
  assert.equal(stripReportJson(code), code);
});

test("keeps a code section saved after the block", () => {
  const saved = 'Text\n\n{ "qualityScore": 1 }\n\n## Fixed Code\n\n```js\nx\n```';

  assert.equal(stripReportJson(saved), "Text\n\n## Fixed Code\n\n```js\nx\n```");
});
