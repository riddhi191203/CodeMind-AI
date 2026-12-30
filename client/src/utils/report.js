export const extensions = {
  javascript: "js", typescript: "ts", python: "py", java: "java",
  cpp: "cpp", c: "c", go: "go", rust: "rs", php: "php",
};

export const modeLabels = {
  review: "Code review", bugfix: "Bug fix", fix: "Bug fix", explain: "Explanation", optimize: "Optimization",
  error: "Error solver", translate: "Translation", refactor: "Refactor", complexity: "Complexity", format: "Format",
};

export const suggestedCode = (report) =>
  report?.refactoredCode || report?.correctedCode || "";

export const scoreTone = (score) => {
  if (score >= 80) return { label: "Good", color: "#34d399" };
  if (score >= 50) return { label: "Needs work", color: "#fbbf24" };
  return { label: "Poor", color: "#fb7185" };
};
