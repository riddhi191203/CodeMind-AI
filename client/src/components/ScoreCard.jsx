import { scoreTone } from "../utils/report";

const sections = [
  ["securityRisks", "Security risks"],
  ["errorFixes", "Fixes"],
  ["optimizationOpportunities", "Optimizations"],
  ["suggestions", "Suggestions"],
];

function ScoreCard({ report }) {
  if (typeof report?.qualityScore !== "number") return null;

  const { label, color } = scoreTone(report.qualityScore);

  return (
    <div data-testid="score-card" className="flex flex-wrap items-center gap-5 rounded-2xl border border-white/10 bg-white/[0.04] p-4">
      <div
        className="grid h-20 w-20 shrink-0 place-items-center rounded-full"
        style={{ background: `conic-gradient(${color} ${report.qualityScore * 3.6}deg, rgba(255,255,255,0.08) 0deg)` }}
      >
        <div className="grid h-16 w-16 place-items-center rounded-full bg-[#111631] text-2xl font-black text-white">
          {report.qualityScore}
        </div>
      </div>
      <div className="min-w-0 flex-1">
        <p className="font-bold text-white">Quality score: {label}</p>
        {report.summary && <p className="mt-1 text-sm leading-6 text-slate-400">{report.summary}</p>}
        <div className="mt-3 flex flex-wrap gap-2 text-xs font-semibold text-slate-300">
          {sections.map(([key, title]) => (
            <span key={key} className="rounded-full border border-white/10 px-3 py-1">
              {title}: {report[key]?.length || 0}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

export default ScoreCard;
