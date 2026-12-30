export const languageNames = {
  javascript: "JavaScript", typescript: "TypeScript", python: "Python", java: "Java",
  cpp: "C++", c: "C", go: "Go", rust: "Rust", php: "PHP",
};

// [pattern, weight]: the heavier the weight, the more telling the pattern.
const signals = {
  php: [[/<\?php/, 10], [/\$\w+\s*=[^=]/, 2], [/\$\w+->/, 4], [/^\s*echo\s+\$/m, 4]],
  rust: [[/\bfn\s+\w+\s*(<[^>]*>)?\(/, 4], [/\blet\s+mut\b/, 5], [/\bprintln!/, 6], [/\buse\s+std::/, 6], [/\bimpl\s+\w+/, 3]],
  go: [[/^package\s+\w+\s*$/m, 4], [/\bfunc\s+(\([^)]*\)\s*)?\w+\s*\(/, 4], [/\bfmt\./, 5], [/\w\s*:=/, 3]],
  java: [[/\bSystem\.out\./, 7], [/\bpublic\s+static\s+void\s+main\b/, 7], [/^import\s+java\./m, 7], [/\b(public|private|protected)\s+(static\s+)?(final\s+)?(class|void|int|String|boolean)\b/, 4]],
  cpp: [[/#include\s*<(iostream|vector|string|map|algorithm|bits\/stdc\+\+\.h)>/, 9], [/\bstd::\w/, 6], [/\busing\s+namespace\b/, 7], [/\bcout\s*<</, 6]],
  c: [[/#include\s*<(stdio|stdlib|string|math)\.h>/, 7], [/\b(printf|scanf|malloc)\s*\(/, 3], [/\bint\s+main\s*\(/, 2]],
  python: [
    [/^\s*def\s+\w+\s*\(.*\).*:\s*(#.*)?$/m, 6],
    [/^\s*(if|for|while|elif|else|class|try|except|with)\b[^{};]*:\s*(#.*)?$/m, 3],
    [/^\s*print\s*\(.*\)\s*(#.*)?$/m, 3],
    [/^\s*(from\s+[\w.]+\s+import\s+[\w*, ]+|import\s+[\w.]+(\s+as\s+\w+)?)\s*$/m, 3],
    [/\bself\.\w|__name__|^\s*elif\b/m, 4],
  ],
  javascript: [
    [/\bconsole\.\w+\s*\(/, 6], [/\b(const|let|var)\s+[\w{}[\], ]+\s*=[^=]/, 3], [/\bfunction\b\s*\w*\s*\(/, 3],
    [/=>/, 2], [/\brequire\s*\(/, 3], [/\bimport\b.+\bfrom\s+["']/, 5], [/\bexport\s+(default|const|function)\b/, 4], [/===|!==/, 2],
  ],
};

const typeAnnotations = [/[\w)?]\s*:\s*(string|number|boolean)\b/, /\binterface\s+\w+\s*(extends\s+\w+\s*)?\{/, /^\s*(export\s+)?type\s+\w+\s*=/m];

// Returns a language id, or null when the code doesn't clearly point to one.
export function detectLanguage(code = "") {
  // Words inside strings say nothing about the language.
  const text = code.replace(/(["'`])(?:\\.|(?!\1)[^\\\n])*\1/g, "$1$1");

  const [[best, score], [, runnerUp]] = Object.entries(signals)
    .map(([language, patterns]) => [
      language,
      patterns.reduce((sum, [pattern, weight]) => sum + (pattern.test(text) ? weight : 0), 0),
    ])
    .sort((a, b) => b[1] - a[1]);

  const typed = typeAnnotations.some((pattern) => pattern.test(text));
  if (typed && (best === "javascript" || score < 3)) return "typescript";

  return score >= 3 && score > runnerUp ? best : null;
}

// The language to switch to, or null to leave the current choice alone.
export function languageToSwitchTo(code, current) {
  const detected = detectLanguage(code);
  // These pairs overlap, so respect what the user already chose.
  const compatible = (current === "cpp" && detected === "c") || (current === "typescript" && detected === "javascript");

  return detected && detected !== current && !compatible ? detected : null;
}
