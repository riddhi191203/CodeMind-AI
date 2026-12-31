// Reads a pasted error or log: which files and lines it names, and which
// errors it repeats. No AI is involved.
const EXTENSIONS = "jsx|tsx|mjs|cjs|js|ts|py|java|kt|go|rs|php|rb|cs|cpp|cc|hpp|c|h|swift|vue|svelte";
const MAX_FRAMES = 30;

// file.ext:12, file.ext:12:5, file.ext(12) and "in file.php on line 12"
const GENERIC = new RegExp(
  `((?:[A-Za-z]:)?[\\w@~.\\-/\\\\\\[\\]]+\\.(?:${EXTENSIONS}))(?:\\?[\\w=&.\\-]*)?(?::(\\d+)(?::\\d+)?|\\((\\d+)(?:,\\d+)?\\)| on line (\\d+))`,
  "g"
);
const PYTHON = /File "([^"]+)", line (\d+)/g;
const JAVA = /\bat ([\w$.]+)\.[\w$<>]+\(([\w$]+\.(?:java|kt)):(\d+)\)/g;
const LIBRARY = /(^|\/)(node_modules|site-packages|dist-packages|vendor)\/|^node:|\/(go\/src|rustc|lib\/python[\d.]+)\//;

export const parseFrames = (text = "") => {
  const frames = [];
  const seen = new Set();

  const add = (position, file, line) => {
    const path = file.replaceAll("\\", "/").replace(/^\/{2,}/, "/");
    const key = `${path}:${line}`;
    if (seen.has(key)) return;
    seen.add(key);
    frames.push({ position, file: path, line: Number(line) });
  };

  let rest = text;
  // Java names only the file; the package says which folder it is in.
  rest = rest.replace(JAVA, (match, qualified, file, line, position) => {
    const folders = qualified.split(".").slice(0, -1).join("/");
    add(position, folders ? `${folders}/${file}` : file, line);
    return " ".repeat(match.length);
  });
  for (const match of rest.matchAll(PYTHON)) add(match.index, match[1], match[2]);
  for (const match of rest.matchAll(GENERIC)) {
    if (/https?:$/.test(rest.slice(Math.max(0, match.index - 6), match.index))) {
      // A browser trace: keep the path, drop the host.
      add(match.index, match[1].replace(/^\/\/[^/]+/, ""), match[2] || match[3] || match[4]);
    } else add(match.index, match[1], match[2] || match[3] || match[4]);
  }

  return frames
    .sort((a, b) => a.position - b.position)
    .slice(0, MAX_FRAMES)
    .map(({ file, line }) => ({ file, line, library: LIBRARY.test(file) }));
};

// The project file a trace means: the one sharing the most of the path's end.
export const matchFrames = (frames, paths) =>
  frames.map((frame) => {
    if (frame.library) return { ...frame, path: null };

    const wanted = frame.file.split("/").reverse();
    let best = 0;
    let found = [];

    for (const path of paths) {
      const parts = path.split("/").reverse();
      let same = 0;
      while (same < parts.length && same < wanted.length && parts[same] === wanted[same]) same += 1;
      if (same > best) [best, found] = [same, [path]];
      else if (same && same === best) found.push(path);
    }

    // Two files fit equally well: say so rather than pick one.
    return { ...frame, path: found.length === 1 ? found[0] : null, ...(found.length > 1 && { candidates: found.slice(0, 5) }) };
  });

const ERROR_LINE = /\b(error|exception|fatal|panic|traceback|failed|failure|warn(ing)?)\b|Error:|Exception:/i;

// The same message with different ids, times and numbers counts as one.
const shapeOf = (line) =>
  line
    .replace(/\d{4}-\d\d-\d\d[T ]\d\d:\d\d:\d\d(\.\d+)?(Z|[+-]\d\d:?\d\d)?/g, "<time>")
    .replace(/\b[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}\b|\b[0-9a-f]{12,}\b/gi, "<id>")
    .replace(/\d+/g, "<n>")
    .trim();

export const groupErrors = (text = "") => {
  const groups = new Map();

  for (const line of text.split("\n")) {
    if (!ERROR_LINE.test(line) || /^\s+at /.test(line)) continue;
    const shape = shapeOf(line);
    const group = groups.get(shape);
    if (group) group.count += 1;
    else groups.set(shape, { message: line.trim().slice(0, 300), count: 1 });
  }
  return [...groups.values()].sort((a, b) => b.count - a.count).slice(0, 10);
};
