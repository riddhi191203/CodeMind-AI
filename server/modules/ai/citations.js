// The model can cite wrongly or name files that don't exist. Check, don't trust.
const FILE_NAME = /^[\w@./-]*[\w-]\.(jsx?|tsx?|mjs|cjs|py|java|go|rs|php|rb|cpp|hpp|c|h|json|ya?ml|md|css|html|sql|sh)$/i;

// Some models cite as 【S5†L197-L199】 whatever they are asked, often with
// typographic dashes. Rewrite that to [S5:197-199].
export const normalizeCitations = (text) =>
  text.replace(/【([^】\n]{1,60})】/g, (whole, inside) => {
    const match = inside
      .replace(/[\u2010-\u2015\u2212]/g, "-")
      .replace(/[\u00a0\u202f]/g, " ")
      .match(/^\s*(S\d+)\s*(?:[†:,]\s*(?:lines?\s*)?L?(\d+)(?:\s*-\s*L?(\d+))?)?\s*$/i);
    if (!match) return whole;
    const [, id, start, end] = match;
    return start ? `[${id}:${start}${end ? `-${end}` : ""}]` : `[${id}]`;
  });

// The same for a stream, where a marker can arrive in pieces: text from an
// unclosed bracket is held back until the rest of it comes.
export const citationStream = () => {
  let pending = "";

  return {
    push(text) {
      pending += text;
      const open = pending.lastIndexOf("【");
      const unclosed = open !== -1 && !pending.includes("】", open) && pending.length - open <= 62;
      const ready = unclosed ? pending.slice(0, open) : pending;
      pending = unclosed ? pending.slice(open) : "";
      return normalizeCitations(ready);
    },
    flush() {
      const rest = pending;
      pending = "";
      return rest;
    },
  };
};

export const checkCitations = (answer, sources, paths) => {
  const byId = new Map(sources.map((source) => [source.id, source]));
  const citations = new Map();
  const unverified = new Set();

  for (const [, inside] of answer.matchAll(/\[(S\d+[^\]\n]*)\]/g)) {
    for (const part of inside.split(/[,;]/)) {
      const match = part.trim().match(/^(S\d+)(?::\s*L?(\d+)(?:\s*[-–]\s*L?(\d+))?)?$/);
      const source = match && byId.get(match[1]);
      if (!source) {
        unverified.add(part.trim());
        continue;
      }

      const start = match[2] ? Number(match[2]) : source.startLine;
      const end = match[3] ? Number(match[3]) : match[2] ? start : source.endLine;
      // Lines outside what the model was shown can't have come from it.
      if (start < source.startLine || end > source.endLine || end < start) {
        unverified.add(part.trim());
        continue;
      }
      citations.set(`${source.id}:${start}-${end}`, { id: source.id, path: source.path, startLine: start, endLine: end });
    }
  }

  // File names written as code that are not in the project.
  const missingFiles = new Set();
  for (const [, token] of answer.matchAll(/`([^`\n]+)`/g)) {
    const name = token.replace(/^\.\//, "");
    if (FILE_NAME.test(name) && !paths.some((path) => path === name || path.endsWith(`/${name}`))) {
      missingFiles.add(name);
    }
  }

  return { citations: [...citations.values()], unverified: [...unverified], missingFiles: [...missingFiles] };
};
