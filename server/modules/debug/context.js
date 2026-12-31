// The code shown to the model: around each line the error names, then whatever
// else matches the words of the error.
import { searchChunks } from "../index/search.js";
import ProjectFile from "../projects/ProjectFile.js";

const AROUND = 20;
const budget = () => Number(process.env.DEBUG_CONTEXT_CHARS) || 12000;

export const buildDebugContext = async (project, text, frames) => {
  const pieces = [];
  let used = 0;

  const add = (path, start, lines) => {
    const end = start + lines.length - 1;
    if (pieces.some((piece) => piece.path === path && start <= piece.endLine && piece.startLine <= end)) return;
    const numbered = lines.map((line, index) => `${start + index}| ${line}`).join("\n");
    if (used + numbered.length > budget()) return;
    used += numbered.length;
    pieces.push({ path, startLine: start, endLine: end, text: numbered });
  };

  for (const frame of frames.filter((item) => item.path).slice(0, 5)) {
    const file = await ProjectFile.findOne({ project, path: frame.path }).select("content").lean();
    const lines = file?.content.replace(/\r\n/g, "\n").split("\n") || [];
    const start = Math.max(1, frame.line - AROUND);
    if (start <= lines.length) add(frame.path, start, lines.slice(start - 1, frame.line + AROUND));
  }

  for (const chunk of await searchChunks(project, text.slice(0, 3000), 10)) {
    add(chunk.path, chunk.startLine, chunk.text.replace(/\r/g, "").split("\n"));
  }
  return pieces;
};
