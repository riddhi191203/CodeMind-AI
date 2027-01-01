import { useState } from "react";
import { DiffEditor } from "@monaco-editor/react";
import { Copy, WandSparkles } from "lucide-react";
import toast from "react-hot-toast";

import api from "../api/api";
import ReviewOutput from "../components/ReviewOutput";
import CodeInput from "../components/tools/CodeInput";
import ResultState from "../components/tools/ResultState";
import ToolLayout from "../components/tools/ToolLayout";
import Tabs from "../components/ui/Tabs";
import MainLayout from "../layouts/MainLayout";
import { languageNames } from "../utils/detectLanguage";
import { getEditorPrefs } from "../utils/editorPrefs";

const goalText = {
  "Clean naming": "Use clear, consistent names.",
  Modularize: "Split the code into small functions.",
  "Remove redundancy": "Remove duplicated and dead code.",
};

const sample = `function calc(a,b,c){
  var r=0;
  if(c=='add'){r=a+b;}
  else if(c=='sub'){r=a-b;}
  else if(c=='mul'){r=a*b;}
  else if(c=='div'){r=a/b;}
  return r;
}`;

const firstCodeBlock = (markdown = "") => markdown.match(/```[\w+-]*\n([\s\S]*?)```/)?.[1]?.trim() || "";

function Refactor() {
  const [language, setLanguage] = useState("javascript");
  const [code, setCode] = useState(sample);
  const [goals, setGoals] = useState(Object.keys(goalText));
  // The code that was sent is kept, so the comparison stays true while editing.
  const [result, setResult] = useState(null);
  const [tab, setTab] = useState("changes");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const toggle = (goal) => setGoals((current) => (current.includes(goal) ? current.filter((item) => item !== goal) : [...current, goal]));

  const refactor = async () => {
    setError("");
    try {
      setLoading(true);
      const { data } = await api.post("/api/review/refactor", {
        language,
        code,
        problemStatement: ["Improve readability.", ...goals.map((goal) => goalText[goal])].join(" "),
      });
      setResult({ before: code, after: data.report?.refactoredCode || firstCodeBlock(data.review), notes: data.review, language });
      setTab("changes");
    } catch (failure) {
      setError(failure.response?.data?.message || "Could not refactor the code. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(result.after);
      toast.success("Copied");
    } catch {
      toast.error("Could not copy");
    }
  };

  return (
    <MainLayout>
      <ToolLayout
        title="Refactor"
        storageKey="codemind-refactor-width"
        controls={
          <>
            <select value={language} onChange={(event) => setLanguage(event.target.value)} aria-label="Language" className="field w-auto">
              {Object.entries(languageNames).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
            </select>
            <fieldset className="flex flex-wrap gap-x-4 gap-y-1">
              <legend className="sr-only">Goals</legend>
              {Object.keys(goalText).map((goal) => (
                <label key={goal} className="flex min-h-8 cursor-pointer items-center gap-1.5 text-sm text-muted">
                  <input type="checkbox" checked={goals.includes(goal)} onChange={() => toggle(goal)} className="accent-accent-fill" />
                  {goal}
                </label>
              ))}
            </fieldset>
          </>
        }
        actions={
          <button type="button" onClick={refactor} disabled={loading} className="btn btn-primary">
            <WandSparkles size={15} />
            {loading ? "Working..." : "Refactor"}
          </button>
        }
        input={<CodeInput label="Original code" value={code} onChange={setCode} language={language} setLanguage={setLanguage} />}
        result={
          <ResultState loading={loading} error={error} onRetry={refactor} hasResult={Boolean(result)} empty="The proposed code and what changed will appear here. Your original is never overwritten.">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Tabs label="Refactor result" value={tab} onChange={setTab} tabs={[["changes", "Changes"], ["notes", "Explanation"]]} />
              <button type="button" onClick={copy} disabled={!result?.after} className="btn btn-secondary">
                <Copy size={14} />
                Copy new code
              </button>
            </div>
            {tab === "notes" || !result?.after ? (
              <ReviewOutput review={result?.notes || ""} />
            ) : (
              <div className="overflow-hidden rounded-lg border border-line">
                <DiffEditor
                  height="55vh"
                  language={result.language}
                  theme={getEditorPrefs().theme}
                  original={result.before}
                  modified={result.after}
                  options={{ readOnly: true, minimap: { enabled: false }, scrollBeyondLastLine: false, automaticLayout: true, renderSideBySide: false }}
                />
              </div>
            )}
          </ResultState>
        }
      />
    </MainLayout>
  );
}

export default Refactor;
