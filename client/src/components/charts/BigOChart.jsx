// Highlights the detected time complexity among the common growth curves.
const curves = [
  ["O(1)", () => 1],
  ["O(log n)", (n) => Math.log2(n + 1)],
  ["O(n)", (n) => n],
  ["O(n log n)", (n) => n * Math.log2(n + 1)],
  ["O(n²)", (n) => n * n],
  ["O(2ⁿ)", (n) => 2 ** n],
];

const SIZE = 12;
const LIMIT = 100;

const classify = (value = "") => {
  const text = value.toLowerCase().replace(/[\s*·×\\]/g, "");
  const match = text.match(/o\((.*)\)/);
  if (!match) return null;

  const term = match[1];
  if (/2\^|\^n|!|ⁿ/.test(term)) return "O(2ⁿ)";
  if (/\^2|²|n\^3|³/.test(term)) return "O(n²)";
  if (/nlog/.test(term)) return "O(n log n)";
  if (/^log/.test(term)) return "O(log n)";
  if (term === "1") return "O(1)";
  if (/^[a-z](\+[a-z])?$/.test(term)) return "O(n)";
  return null;
};

const path = (fn) =>
  Array.from({ length: SIZE }, (_, i) => {
    const n = i + 1;
    const x = 10 + (i / (SIZE - 1)) * 330;
    const y = 140 - (Math.min(fn(n), LIMIT) / LIMIT) * 130;
    return `${x},${y}`;
  }).join(" ");

function BigOChart({ time }) {
  const detected = classify(time);

  return (
    <div>
      <svg viewBox="0 0 420 150" className="w-full" role="img" aria-label={detected ? `Growth curves with ${detected} highlighted` : "Common growth curves"}>
        {curves.map(([name, fn], index) => {
          const active = name === detected;
          const last = Math.min(fn(SIZE), LIMIT);
          return (
            <g key={name}>
              <polyline fill="none" points={path(fn)} stroke={active ? "var(--color-accent)" : "rgba(148,163,184,0.35)"} strokeWidth={active ? 4 : 1.5} />
              <text
                x="348"
                // Flat curves would collide at the baseline, so stack their labels.
                y={index < 3 ? 142 - index * 14 : 144 - (last / LIMIT) * 130 + (index - 4) * 12}
                fontSize="11"
                fill={active ? "var(--color-fg)" : "var(--color-muted)"}
                fontWeight={active ? 700 : 400}
              >
                {name}
              </text>
            </g>
          );
        })}
      </svg>
      <p className="mt-2 text-sm text-slate-400">
        {detected ? <>Your code is closest to <b className="text-white">{detected}</b>.</> : "Run the analyzer to highlight your code."}
      </p>
    </div>
  );
}

export default BigOChart;
