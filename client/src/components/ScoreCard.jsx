import { ChevronRight } from "lucide-react";

import StatusBadge from "./ui/StatusBadge";
import { scoreTone } from "../utils/report";

// Security first: it is the group most worth reading.
const sections = [
  ["securityRisks", "Security risks", "danger"],
  ["errorFixes", "Fixes", "warning"],
  ["optimizationOpportunities", "Optimizations", "neutral"],
  ["suggestions", "Suggestions", "neutral"],
  ["bestPractices", "Best practices", "neutral"],
];

function ScoreCard({ report }) {
  if (typeof report?.qualityScore !== "number") return null;

  const { label, color } = scoreTone(report.qualityScore);

  return (
    <div data-testid="score-card" className="overflow-hidden rounded-lg border border-line">
      <div className="p-4">
        <p className="flex flex-wrap items-baseline gap-x-2">
          <span className="text-2xl font-semibold tabular-nums">{report.qualityScore}</span>
          <span className="text-sm text-muted">of 100</span>
          <span className="text-sm font-medium" style={{ color }}>Quality score: {label}</span>
        </p>
        <div aria-hidden="true" className="mt-2 h-1.5 rounded-full bg-line">
          <div className="h-full rounded-full" style={{ width: `${report.qualityScore}%`, background: color }} />
        </div>
        {report.summary && <p className="mt-3 text-sm leading-6 text-muted">{report.summary}</p>}
      </div>

      {sections.map(([key, title, tone]) => {
        const items = report[key] || [];
        if (!items.length) return null;
        return (
          <details key={key} open={key === "securityRisks"} className="group border-t border-line">
            <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-2.5 text-sm font-medium hover:bg-hover">
              <ChevronRight size={14} className="text-subtle group-open:rotate-90" />
              <span className="mr-auto">{title}</span>
              <StatusBadge tone={tone}>{items.length}</StatusBadge>
            </summary>
            <ul className="space-y-2 px-4 pb-3 pl-10 text-sm leading-6 text-muted">
              {items.map((item, index) => <li key={index} className="list-disc break-words">{item}</li>)}
            </ul>
          </details>
        );
      })}
    </div>
  );
}

export default ScoreCard;
