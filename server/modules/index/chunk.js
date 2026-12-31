// Cuts a file into searchable pieces that follow its functions and classes.
const WINDOW = 60;
const OVERLAP = 5;
const MAX_CHARS = 4000;

export const chunkFile = (content, symbols) => {
  const lines = content.replace(/\n$/, "").split("\n");
  const chunks = [];

  const add = (start, end, symbol) => {
    for (let from = start; from <= end; from += WINDOW - OVERLAP) {
      const to = Math.min(end, from + WINDOW - 1);
      const text = lines.slice(from - 1, to).join("\n").slice(0, MAX_CHARS);
      if (text.trim()) chunks.push({ startLine: from, endLine: to, symbol, text });
      if (to === end) break;
    }
  };

  // Innermost symbols get their own chunk; a class is not repeated around its methods.
  const contains = (a, b) => a !== b && a.startLine <= b.startLine && a.endLine >= b.endLine && a.endLine - a.startLine > b.endLine - b.startLine;
  const leaves = symbols.filter((symbol) => !symbols.some((other) => contains(symbol, other)));

  let next = 1;
  const fill = (upTo) => {
    if (upTo < next) return;
    const around = symbols.filter((symbol) => symbol.startLine <= next && symbol.endLine >= upTo).at(-1);
    add(next, upTo, around?.name || "");
  };

  for (const symbol of leaves) {
    if (symbol.startLine < next) continue;
    fill(symbol.startLine - 1);
    add(symbol.startLine, Math.min(symbol.endLine, lines.length), symbol.name);
    next = symbol.endLine + 1;
  }
  fill(lines.length);

  return chunks;
};
