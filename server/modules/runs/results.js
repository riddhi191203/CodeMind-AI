// Turns what GitHub reports about a finished job into a result.

const stepRan = (steps, name) => steps.some((step) => step.name === name && step.conclusion === "success");

const resultOf = (steps, number) =>
  stepRan(steps, `Result ${number}: passed`) ? "passed" : stepRan(steps, `Result ${number}: failed`) ? "failed" : null;

export const outcomeOf = (kind, steps) => {
  const before = resultOf(steps, 1);
  if (kind === "tests") return before || "error";

  const after = resultOf(steps, 2);
  if (before === "passed") return "not reproduced";
  if (before === "failed" && after) return after === "passed" ? "verified" : "still failing";
  return "error";
};

const OUTPUT_CHARS = 4000;

// The test output from a job's log. Each line starts with a timestamp.
export const outputOf = (log) => {
  const text = log.replace(/\x1b\[[0-9;]*m/g, "").replace(/^\uFEFF?\d{4}-\d\d-\d\dT[\d:.]+Z /gm, "").replace(/\r/g, "");
  const parts = [...text.matchAll(/^<CODEMIND (\d)>\n([\s\S]*?)^<\/CODEMIND \1>$/gm)].map(([, number, body], index, all) => {
    const title = all.length > 1 ? `--- ${number === "1" ? "Before" : "After"} the change ---\n` : "";
    return title + body.trim().slice(-OUTPUT_CHARS);
  });
  // No markers means the job stopped before the test: show how it ended.
  return parts.length ? parts.join("\n\n") : text.trim().slice(-OUTPUT_CHARS);
};
