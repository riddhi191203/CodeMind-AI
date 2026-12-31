// Turns the model's proposed edits into a diff, after checking each one against
// the real file. Nothing is changed in the project and nothing is run.
import { countSyntaxErrors } from "../index/parse.js";

const CONTEXT = 3;

// Whole lines touched by replacing `find` with `replace`.
const locate = (content, find, replace) => {
  const at = content.indexOf(find);
  if (at < 0) return { problem: "the code to replace is not in the file" };
  if (content.indexOf(find, at + 1) >= 0) return { problem: "the code to replace appears more than once" };

  const start = content.lastIndexOf("\n", at - 1) + 1;
  const lineEnd = content.indexOf("\n", at + find.length - 1);
  const end = lineEnd < 0 ? content.length : lineEnd;
  const before = content.slice(start, end);
  const after = content.slice(start, at) + replace + content.slice(at + find.length, end);
  const first = content.slice(0, start).split("\n").length;

  return { first, removed: before.split("\n"), added: after === "" ? [] : after.replace(/\n$/, "").split("\n") };
};

const fileDiff = (path, lines, hunks) => {
  const out = [`--- a/${path}`, `+++ b/${path}`];
  let shift = 0;
  let index = 0;

  while (index < hunks.length) {
    // Edits close together share one block, or the blocks would overlap.
    let last = index;
    while (last + 1 < hunks.length && hunks[last + 1].first - (hunks[last].first + hunks[last].removed.length) <= CONTEXT * 2) last += 1;

    const from = Math.max(1, hunks[index].first - CONTEXT);
    const to = Math.min(lines.length, hunks[last].first + hunks[last].removed.length - 1 + CONTEXT);
    const body = [];
    let line = from;
    let grown = 0;

    for (const hunk of hunks.slice(index, last + 1)) {
      while (line < hunk.first) body.push(` ${lines[line++ - 1]}`);
      body.push(...hunk.removed.map((text) => `-${text}`), ...hunk.added.map((text) => `+${text}`));
      line += hunk.removed.length;
      grown += hunk.added.length - hunk.removed.length;
    }
    while (line <= to) body.push(` ${lines[line++ - 1]}`);

    out.push(`@@ -${from},${to - from + 1} +${from + shift},${to - from + 1 + grown} @@`, ...body);
    shift += grown;
    index = last + 1;
  }
  return out.join("\n");
};

// `files` maps a path to { language, content }. Returns one entry per file.
export const buildChanges = async (edits, files) => {
  const byPath = new Map();
  const rejected = [];

  for (const edit of edits) {
    const path = String(edit?.path ?? "");
    const file = files.get(path);
    const why = String(edit?.why ?? "").slice(0, 600);
    const content = file?.content.replace(/\r\n/g, "\n");
    const find = String(edit?.find ?? "").replace(/\r\n/g, "\n");
    const replace = String(edit?.replace ?? "").replace(/\r\n/g, "\n");

    if (!file || !find.trim() || find === replace) {
      rejected.push({ path: path.slice(0, 400), why, problem: !file ? "not a file the model was shown" : "no change" });
      continue;
    }
    const hunk = locate(content, find, replace);
    const entry = byPath.get(path) || { path, language: file.language, content, hunks: [], reasons: [] };

    const overlaps = !hunk.problem && entry.hunks.some((other) => hunk.first < other.first + other.removed.length && other.first < hunk.first + hunk.removed.length);
    if (hunk.problem || overlaps) {
      rejected.push({ path, why, problem: hunk.problem || "overlaps another change" });
      continue;
    }
    entry.hunks.push(hunk);
    entry.reasons.push(why);
    byPath.set(path, entry);
  }

  const changes = [];
  for (const entry of byPath.values()) {
    const lines = entry.content.replace(/\n$/, "").split("\n");
    entry.hunks.sort((a, b) => a.first - b.first);

    const patched = [...lines];
    for (const hunk of [...entry.hunks].reverse()) patched.splice(hunk.first - 1, hunk.removed.length, ...hunk.added);

    const before = await countSyntaxErrors(entry.path, entry.language, lines.join("\n"));
    const after = before === null ? null : await countSyntaxErrors(entry.path, entry.language, patched.join("\n"));

    changes.push({
      path: entry.path,
      why: entry.reasons.filter(Boolean).join(" "),
      diff: fileDiff(entry.path, lines, entry.hunks),
      syntax: after === null ? "not checked" : after > before ? "new errors" : "ok",
    });
  }
  return { changes, rejected };
};
