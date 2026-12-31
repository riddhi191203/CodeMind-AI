import { useEffect, useState } from "react";
import { Copy, ExternalLink, Play } from "lucide-react";
import toast from "react-hot-toast";

import { getRun, getRunSetup, listRuns, startRun } from "../../services/runs.api";

const message = (error, fallback) => error.response?.data?.message || fallback;
const POLL_MS = 8000;

const OUTCOMES = {
  passed: ["The test passed", "text-emerald-300"],
  failed: ["The test failed", "text-rose-300"],
  verified: ["Verified: the test failed before the change and passed after it", "text-emerald-300"],
  "not reproduced": ["Not verified", "text-amber-200"],
  "still failing": ["Not verified", "text-rose-300"],
  error: ["The run did not finish", "text-amber-200"],
};

function Setup({ setup, onAgain }) {
  const copy = () => navigator.clipboard.writeText(setup.workflow).then(() => toast.success("Copied")).catch(() => toast.error("Could not copy"));

  return (
    <div className="mt-3 rounded-lg border border-white/10 p-3 text-sm text-slate-300">
      {setup.state === "permission" ? (
        <p>CodeMind needs the <strong>Actions</strong> permission (read and write) on its GitHub App. Once it is added, accept it on GitHub under Settings, Applications, then try again.</p>
      ) : (
        <>
          <p>One time only: add the workflow file <span className="break-all font-mono text-xs">{setup.path}</span> to your default branch. It runs on your GitHub Actions minutes, with no secrets and no permission to change the repository.</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <a href={setup.createUrl} target="_blank" rel="noreferrer" className="btn btn-secondary"><ExternalLink size={15} />Add it on GitHub</a>
            <button type="button" onClick={copy} className="btn btn-secondary"><Copy size={15} />Copy the file</button>
          </div>
          <details className="mt-2">
            <summary className="cursor-pointer text-slate-400">Read it first</summary>
            <pre className="mt-2 max-h-60 overflow-auto rounded-lg bg-black/40 p-3 font-mono text-xs">{setup.workflow}</pre>
          </details>
        </>
      )}
      <button type="button" onClick={onAgain} className="btn btn-primary mt-3">I did it, run the test</button>
    </div>
  );
}

// Runs a stored test on the user's GitHub Actions and shows what happened.
// `request` says which one; runs made before `since` belong to an older test.
export default function TestRunner({ projectId, request, since, label, onResult }) {
  const [run, setRun] = useState(null);
  const [setup, setSetup] = useState(null);
  const [starting, setStarting] = useState(false);
  const { kind, path, testPath, sessionId, attempt } = request;

  useEffect(() => {
    let current = true;
    listRuns(projectId)
      .then(({ data }) => {
        const found = data.runs.find((item) =>
          item.kind === kind &&
          (kind === "tests" ? item.testPath === testPath : item.sessionId === sessionId && item.attempt === attempt) &&
          !(since && new Date(item.createdAt) < new Date(since)));
        if (current) setRun(found || null);
      })
      .catch(() => {});
    return () => {
      current = false;
    };
  }, [projectId, kind, testPath, sessionId, attempt, since]);

  useEffect(() => {
    onResult?.(run);
    if (!run || run.status === "done") return;
    const timer = setTimeout(async () => {
      try {
        const { data } = await getRun(projectId, run.id);
        setRun(data.run);
      } catch (error) {
        toast.error(message(error, "Could not check the run"));
        // A new object, so the check is tried again.
        setRun({ ...run });
      }
    }, POLL_MS);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run]);

  const start = async () => {
    try {
      setStarting(true);
      const { data: ready } = await getRunSetup(projectId);
      if (ready.state !== "ready") return setSetup(ready);
      setSetup(null);
      const body = kind === "tests" ? { kind, path } : { kind, sessionId, attempt };
      const { data } = await startRun(projectId, body);
      setRun(data.run);
    } catch (error) {
      toast.error(message(error, "Could not start the run"));
    } finally {
      setStarting(false);
    }
  };

  const active = run && run.status !== "done";
  const [title, colour] = OUTCOMES[run?.outcome] || [];

  return (
    <div className="mt-3">
      <button type="button" onClick={start} disabled={starting || active} className="btn btn-primary">
        <Play size={15} />
        {starting ? "Starting..." : active ? "Running..." : label}
      </button>
      <p className="mt-2 text-xs text-slate-500">This runs the code above in your repository's GitHub Actions, with network access. Read it first.</p>

      {setup && <Setup setup={setup} onAgain={start} />}

      {run && (
        <div role="status" className="mt-3 text-sm">
          {active ? (
            <p className="text-slate-300">{run.status === "waiting" ? "Waiting for GitHub to start..." : "Running on GitHub. This usually takes a few minutes."}</p>
          ) : (
            <p className={colour}>{title}</p>
          )}
          {run.message && <p className="mt-1 text-slate-400">{run.message}</p>}
          <p className="mt-1 text-xs text-slate-500">
            Commit {run.sha?.slice(0, 7)}
            {run.url && <> · <a href={run.url} target="_blank" rel="noreferrer" className="text-violet-300 hover:underline">Open the run on GitHub</a></>}
          </p>
          {run.output && <pre className="mt-2 max-h-72 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-black/40 p-3 font-mono text-xs text-slate-200">{run.output}</pre>}
        </div>
      )}
    </div>
  );
}
