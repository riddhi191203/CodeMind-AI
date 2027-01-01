import { useState } from "react";
import { Gauge } from "lucide-react";

import api from "../api/api";
import BigOChart from "../components/charts/BigOChart";
import ReviewOutput from "../components/ReviewOutput";
import CodeInput from "../components/tools/CodeInput";
import ResultState from "../components/tools/ResultState";
import ToolLayout from "../components/tools/ToolLayout";
import MainLayout from "../layouts/MainLayout";
import { languageNames } from "../utils/detectLanguage";

const sample = `function hasDuplicates(arr) {
  for (let i = 0; i < arr.length; i++) {
    for (let j = i + 1; j < arr.length; j++) {
      if (arr[i] === arr[j]) return true;
    }
  }
  return false;
}`;

function Complexity() {
  const [language, setLanguage] = useState("javascript");
  const [code, setCode] = useState(sample);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const analyze = async () => {
    setError("");
    try {
      setLoading(true);
      const { data } = await api.post("/api/review/complexity", { language, code });
      setResult(data);
    } catch (failure) {
      setError(failure.response?.data?.message || "Could not analyse the code. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const complexity = result?.report?.complexity;

  return (
    <MainLayout>
      <ToolLayout
        title="Complexity"
        storageKey="codemind-complexity-width"
        controls={
          <select value={language} onChange={(event) => setLanguage(event.target.value)} aria-label="Language" className="field w-auto">
            {Object.entries(languageNames).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
          </select>
        }
        actions={
          <button type="button" onClick={analyze} disabled={loading} className="btn btn-primary">
            <Gauge size={15} />
            {loading ? "Analysing..." : "Analyze"}
          </button>
        }
        input={<CodeInput label="Code" value={code} onChange={setCode} language={language} setLanguage={setLanguage} />}
        result={
          <ResultState loading={loading} error={error} onRetry={analyze} hasResult={Boolean(result)} empty="Time and space complexity, the reasoning and possible improvements will appear here.">
            <dl className="grid grid-cols-2 divide-x divide-line rounded-lg border border-line">
              {[["Time", complexity?.time], ["Space", complexity?.space]].map(([title, value]) => (
                <div key={title} className="min-w-0 p-3">
                  <dt className="text-xs text-muted">{title} complexity</dt>
                  <dd className="mt-1 break-words font-mono text-sm font-medium">{value || "Not given"}</dd>
                </div>
              ))}
            </dl>
            <BigOChart time={complexity?.time} />
            <ReviewOutput review={result?.review || ""} />
          </ResultState>
        }
      />
    </MainLayout>
  );
}

export default Complexity;
