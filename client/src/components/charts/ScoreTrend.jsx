import { useState } from "react";

const WIDTH = 600;
const HEIGHT = 200;
const PAD = { top: 12, right: 12, bottom: 12, left: 32 };
const COLOR = "var(--color-accent)";

function ScoreTrend({ points }) {
  const [active, setActive] = useState(null);

  const x = (index) =>
    points.length === 1
      ? (PAD.left + WIDTH - PAD.right) / 2
      : PAD.left + (index / (points.length - 1)) * (WIDTH - PAD.left - PAD.right);
  const y = (score) => PAD.top + (1 - score / 100) * (HEIGHT - PAD.top - PAD.bottom);
  const current = active === null ? points[points.length - 1] : points[active];

  return (
    <div>
      <p className="mb-2 text-sm text-slate-400" aria-live="polite">
        <span className="font-bold text-white">{current.score}</span> on{" "}
        {new Date(current.createdAt).toLocaleDateString()}
      </p>
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="w-full" role="img" aria-label="Quality score of recent reports">
        {[0, 50, 100].map((tick) => (
          <g key={tick}>
            <line x1={PAD.left} x2={WIDTH - PAD.right} y1={y(tick)} y2={y(tick)} stroke="rgba(255,255,255,0.08)" />
            <text x={PAD.left - 8} y={y(tick) + 4} textAnchor="end" fontSize="11" fill="var(--color-muted)">{tick}</text>
          </g>
        ))}
        <polyline
          fill="none"
          stroke={COLOR}
          strokeWidth="2"
          strokeLinejoin="round"
          points={points.map((point, index) => `${x(index)},${y(point.score)}`).join(" ")}
        />
        {points.map((point, index) => (
          <g key={index} onMouseEnter={() => setActive(index)} onMouseLeave={() => setActive(null)}>
            <circle cx={x(index)} cy={y(point.score)} r="12" fill="transparent" />
            <circle cx={x(index)} cy={y(point.score)} r={active === index ? 6 : 4} fill={COLOR} stroke="var(--color-surface)" strokeWidth="2" />
          </g>
        ))}
      </svg>
      <table className="sr-only">
        <caption>Quality score of recent reports</caption>
        <tbody>
          {points.map((point, index) => (
            <tr key={index}>
              <th>{new Date(point.createdAt).toLocaleDateString()}</th>
              <td>{point.score}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default ScoreTrend;
