import { useState } from "react";
import { DiffEditor } from "@monaco-editor/react";

import ReviewOutput from "./ReviewOutput";
import ScoreCard from "./ScoreCard";
import { suggestedCode } from "../utils/report";

// Used by both the private report page and the public share page.
function ReportView({ review }) {
  const [tab, setTab] = useState("report");
  const suggestion = suggestedCode(review.report);

  const tabs = [
    ["report", "AI report"],
    ...(suggestion ? [["diff", review.mode === "translate" ? "Side by side" : "Code diff"]] : []),
    ["source", "Original code"],
  ];

  return (
    <div className="space-y-5">
      <ScoreCard report={review.report} />

      <div role="tablist" className="flex flex-wrap gap-2">
        {tabs.map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
            className={`rounded-xl border px-4 py-2 text-sm font-semibold ${
              tab === key
                ? "border-violet-400 bg-violet-500/20 text-white"
                : "border-white/10 text-slate-300 hover:bg-white/10"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="min-w-0 panel p-5">
        {tab === "report" && <ReviewOutput review={review.review || ""} />}

        {tab === "diff" && (
          <DiffEditor
            height="65vh"
            originalLanguage={review.language}
            modifiedLanguage={review.targetLanguage || review.language}
            theme="vs-dark"
            original={review.code}
            modified={suggestion}
            options={{
              readOnly: true,
              minimap: { enabled: false },
              scrollBeyondLastLine: false,
              automaticLayout: true,
              useInlineViewWhenSpaceIsLimited: true,
            }}
          />
        )}

        {tab === "source" && (
          <pre className="overflow-auto font-mono text-sm leading-6 text-slate-200">{review.code}</pre>
        )}
      </div>
    </div>
  );
}

export default ReportView;
