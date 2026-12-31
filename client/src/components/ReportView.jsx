import { useState } from "react";
import { DiffEditor } from "@monaco-editor/react";

import ReviewOutput from "./ReviewOutput";
import ScoreCard from "./ScoreCard";
import Tabs from "./ui/Tabs";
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

      <Tabs tabs={tabs} value={tab} onChange={setTab} label="Report view" />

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
