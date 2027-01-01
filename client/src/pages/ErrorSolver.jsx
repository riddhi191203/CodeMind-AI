import { useState } from "react";
import { Bug } from "lucide-react";

import api from "../api/api";
import ReviewOutput from "../components/ReviewOutput";
import CodeInput from "../components/tools/CodeInput";
import ResultState from "../components/tools/ResultState";
import ToolLayout from "../components/tools/ToolLayout";
import MainLayout from "../layouts/MainLayout";
import { languageNames } from "../utils/detectLanguage";

function ErrorSolver() {
  const [language, setLanguage] = useState("python");
  const [code, setCode] = useState("def divide(a, b):\n    return a / b\n\nprint(divide(10, 0))");
  const [errorMessage, setErrorMessage] = useState("ZeroDivisionError: division by zero");
  const [stackTrace, setStackTrace] = useState('File "main.py", line 2, in divide\n  return a / b\nZeroDivisionError: division by zero');
  const [expected, setExpected] = useState("");
  const [output, setOutput] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const solve = async () => {
    setError("");
    try {
      setLoading(true);
      const { data } = await api.post("/api/review/error-solver", { language, code, errorMessage, stackTrace, problemStatement: expected });
      setOutput(data.review);
    } catch (failure) {
      setError(failure.response?.data?.message || "Could not analyse the error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <MainLayout>
      <ToolLayout
        title="Error Solver"
        storageKey="codemind-error-width"
        controls={
          <select value={language} onChange={(event) => setLanguage(event.target.value)} aria-label="Language" className="field w-auto">
            {Object.entries(languageNames).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
          </select>
        }
        actions={
          <button type="button" onClick={solve} disabled={loading} className="btn btn-primary">
            <Bug size={15} />
            {loading ? "Analysing..." : "Find the cause"}
          </button>
        }
        input={
          <>
            <div className="grid gap-3 p-3 sm:grid-cols-2">
              <label className="text-xs font-medium text-muted">
                Error message
                <textarea rows={2} maxLength={4000} value={errorMessage} onChange={(event) => setErrorMessage(event.target.value)} className="field mt-1 resize-y font-mono" />
              </label>
              <label className="text-xs font-medium text-muted">
                What should happen (optional)
                <textarea rows={2} maxLength={2000} value={expected} onChange={(event) => setExpected(event.target.value)} className="field mt-1 resize-y" />
              </label>
            </div>
            <CodeInput label="Stack trace" value={stackTrace} onChange={setStackTrace} className="h-40 shrink-0" />
            <CodeInput label="Source code" value={code} onChange={setCode} language={language} setLanguage={setLanguage} />
          </>
        }
        result={
          <ResultState loading={loading} error={error} onRetry={solve} hasResult={Boolean(output)} empty="The likely cause, a corrected version and how to check it will appear here. Nothing is run or changed for you.">
            <ReviewOutput review={output} />
          </ResultState>
        }
      />
    </MainLayout>
  );
}

export default ErrorSolver;
