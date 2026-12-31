// Reads the patch GitHub gives for one file, so every comment can be tied to a
// line that really is in the diff.

// Each line of the patch with its number in the new file (null for removed lines).
export const parsePatch = (patch = "") => {
  const lines = [];
  let next = 0;

  for (const raw of patch.split("\n")) {
    const hunk = raw.match(/^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@/);
    if (hunk) {
      next = Number(hunk[1]);
      lines.push({ type: "@", line: null, text: raw });
    } else if (next && /^[ +-]/.test(raw)) {
      const type = raw[0];
      lines.push({ type, line: type === "-" ? null : next++, text: raw.slice(1) });
    }
    // Anything else ("\ No newline at end of file") is not a line of code.
  }
  return lines;
};

// What the model reads: the new file's line numbers beside each line.
export const numbered = (path, status, lines) =>
  [
    `### ${path} (${status})`,
    ...lines.map((item) => (item.type === "@" ? item.text : `${String(item.line ?? "").padStart(5)} ${item.type} ${item.text}`)),
  ].join("\n");

// The line a comment belongs on. The model quotes the code it means, which
// catches a wrong number; null when it can't be placed for certain.
export const anchorLine = (lines, line, quote) => {
  const usable = lines.filter((item) => item.line !== null && item.type !== "@");
  const wanted = String(quote ?? "").trim();
  const claimed = usable.find((item) => item.line === Number(line));

  if (!wanted) return claimed?.line ?? null;
  if (claimed?.text.trim() === wanted) return claimed.line;

  const matches = usable.filter((item) => item.text.trim() === wanted);
  matches.sort((a, b) => Math.abs(a.line - line) - Math.abs(b.line - line));
  return matches[0]?.line ?? null;
};
