import { useEffect, useState } from "react";
import { Bug, Copy, Download, Trash2 } from "lucide-react";
import toast from "react-hot-toast";

import TestRunner from "./TestRunner";
import { writeBugTest } from "../../services/runs.api";
import { debugProject, deleteDebugSession, getDebugSession, listDebugSessions } from "../../services/projects.api";

const message = (error, fallback) => error.response?.data?.message || fallback;
const link = "cursor-pointer break-all text-left font-mono text-xs text-violet-300 hover:underline";
const SYNTAX = { ok: "No new syntax errors", "new errors": "Adds a syntax error: check before using", "not checked": "Syntax not checked" };

function Diff({ text }) {
  return (
    <pre className="mt-2 max-h-72 overflow-auto rounded-lg bg-black/40 py-2 font-mono text-xs">
      {text.split("\n").slice(2).map((line, index) => (
        <span key={index} className={`block px-3 ${line[0] === "+" ? "bg-emerald-500/10 text-emerald-200" : line[0] === "-" ? "bg-rose-500/10 text-rose-200" : line[0] === "@" ? "text-slate-500" : "text-slate-300"}`}>
          {line || " "}
        </span>
      ))}
    </pre>
  );
}

// A test that shows the bug, run before and after the suggested change.
function FixCheck({ attempt, index, projectId, sessionId, onResult }) {
  const [repro, setRepro] = useState(attempt.repro || null);
  const [writing, setWriting] = useState(false);
  // Runs of an earlier version of the test say nothing about this one.
  const [since, setSince] = useState(undefined);

  const write = async () => {
    try {
      setWriting(true);
      const { data } = await writeBugTest(projectId, sessionId, index);
      setSince(new Date().toISOString());
      onResult(null);
      setRepro(data.repro);
    } catch (error) {
      toast.error(message(error, "Could not write the test"));
    } finally {
      setWriting(false);
    }
  };

  return (
    <section aria-label="Check the fix" className="mt-4 border-t border-white/10 pt-3">
      <h4 className="text-sm font-semibold text-white">Check the fix with a test</h4>
      <p className="mt-1 text-sm text-slate-400">A test that fails now and passes with the change verifies it.</p>
      {repro && (
        <>
          <p className="mt-2 break-all font-mono text-xs text-white">{repro.testPath}</p>
          <pre className="mt-1 max-h-72 overflow-auto rounded-lg bg-black/40 p-3 font-mono text-xs text-slate-200">{repro.code}</pre>
        </>
      )}
      <button type="button" onClick={write} disabled={writing} className="btn btn-secondary mt-3">
        {writing ? "Writing..." : repro ? "Write another test" : "Write a test for this bug"}
      </button>
      {repro && (
        <TestRunner key={since} projectId={projectId} request={{ kind: "fix", sessionId, attempt: index }} since={since} label="Run before and after on GitHub" onResult={onResult} />
      )}
    </section>
  );
}

function Attempt({ attempt, number, onOpen, projectId, sessionId, github }) {
  const [run, setRun] = useState(null);
  const verified = run?.outcome === "verified";
  const patch = `${attempt.changes.map((change) => change.diff).join("\n")}\n`;
  const found = attempt.frames.filter((frame) => frame.path);

  const copy = () =>
    navigator.clipboard.writeText(patch).then(() => toast.success("Patch copied")).catch(() => toast.error("Could not copy"));

  const download = () => {
    const address = URL.createObjectURL(new Blob([patch], { type: "text/x-diff" }));
    const anchor = document.createElement("a");
    anchor.href = address;
    anchor.download = "suggested-fix.patch";
    anchor.click();
    URL.revokeObjectURL(address);
  };

  const at = (path, line) => onOpen(path, { startLine: line, endLine: line });

  return (
    <article aria-label={`Attempt ${number}`} className="panel p-4">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-sm font-semibold text-white">Attempt {number}</h3>
        <span className={`rounded-full border px-2 py-0.5 text-xs ${verified ? "border-emerald-400/40 bg-emerald-500/10 text-emerald-200" : "border-amber-400/40 bg-amber-500/10 text-amber-200"}`}>
          {verified ? "Verified by a test" : "Suggested, not verified"}
        </span>
        <span className="text-xs text-slate-500">{attempt.confidence} confidence</span>
      </div>

      <p className="mt-3 whitespace-pre-wrap break-words text-sm text-slate-200">{attempt.cause}</p>

      {(found.length > 0 || attempt.evidence.length > 0) && (
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {found.length > 0 && (
            <div className="min-w-0">
              <h4 className="mb-1 text-xs font-semibold uppercase text-slate-400">Named in the error</h4>
              <ul>{found.slice(0, 8).map((frame) => <li key={`${frame.path}:${frame.line}`}><button type="button" onClick={() => at(frame.path, frame.line)} className={link}>{frame.path}:{frame.line}</button></li>)}</ul>
            </div>
          )}
          {attempt.evidence.length > 0 && (
            <div className="min-w-0">
              <h4 className="mb-1 text-xs font-semibold uppercase text-slate-400">Evidence</h4>
              <ul className="space-y-1">
                {attempt.evidence.map((item, index) => (
                  <li key={index} className="text-xs text-slate-400">
                    <button type="button" onClick={() => at(item.path, item.line)} className={link}>{item.path}:{item.line}</button> {item.note}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {attempt.groups.length > 1 && (
        <details className="mt-3 text-sm text-slate-400">
          <summary className="cursor-pointer">{attempt.groups.length} different errors in the log</summary>
          <ul className="mt-2 space-y-1 font-mono text-xs">
            {attempt.groups.map((group) => <li key={group.message} className="break-all">{group.count}× {group.message}</li>)}
          </ul>
        </details>
      )}

      {attempt.changes.map((change) => (
        <div key={change.path} className="mt-4">
          <p className="break-all font-mono text-xs text-white">{change.path}</p>
          <p className="mt-1 text-sm text-slate-400">{change.why}</p>
          <p className={`mt-1 text-xs ${change.syntax === "new errors" ? "text-rose-300" : "text-slate-500"}`}>Matches your file · {SYNTAX[change.syntax]}</p>
          <Diff text={change.diff} />
        </div>
      ))}
      {attempt.changes.length === 0 && <p className="mt-3 text-sm text-slate-400">No code change is suggested.</p>}
      {attempt.rejected.length > 0 && (
        <p className="mt-2 text-xs text-slate-500">
          Left out {attempt.rejected.length} suggested {attempt.rejected.length === 1 ? "edit" : "edits"} that did not match your files ({attempt.rejected.map((item) => item.problem).join("; ")}).
        </p>
      )}

      {attempt.check && <p className="mt-3 whitespace-pre-wrap break-words text-sm text-slate-300"><strong className="text-slate-400">To confirm it: </strong>{attempt.check}</p>}

      {attempt.changes.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" onClick={copy} className="btn btn-secondary"><Copy size={15} />Copy patch</button>
          <button type="button" onClick={download} className="btn btn-secondary"><Download size={15} />Download patch</button>
        </div>
      )}
      {github && attempt.changes.length > 0 && (
        <FixCheck attempt={attempt} index={number - 1} projectId={projectId} sessionId={sessionId} onResult={setRun} />
      )}
    </article>
  );
}

export default function DebugPanel({ projectId, github, onOpen }) {
  const [sessions, setSessions] = useState([]);
  const [session, setSession] = useState(null);
  const [error, setError] = useState("");
  const [expected, setExpected] = useState("");
  const [working, setWorking] = useState(false);

  const load = () => listDebugSessions(projectId).then(({ data }) => setSessions(data.sessions)).catch(() => {});

  useEffect(() => {
    load();
    // The component is remounted for another project.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const submit = async (event) => {
    event.preventDefault();
    try {
      setWorking(true);
      const { data } = await debugProject(projectId, { error, expected: expected || undefined, sessionId: session?.id });
      setSession(data.session);
      setError("");
      setExpected("");
      await load();
    } catch (err) {
      toast.error(message(err, "Could not analyse the error"));
    } finally {
      setWorking(false);
    }
  };

  const open = async (id) => {
    if (!id) return setSession(null);
    try {
      const { data } = await getDebugSession(projectId, id);
      setSession(data.session);
    } catch (err) {
      toast.error(message(err, "Could not open it"));
    }
  };

  const remove = async () => {
    try {
      await deleteDebugSession(projectId, session.id);
      setSession(null);
      await load();
    } catch (err) {
      toast.error(message(err, "Delete failed"));
    }
  };

  const full = session && session.attempts.length >= 5;

  return (
    <div className="space-y-3">
      {sessions.length > 0 && (
        <div className="flex flex-wrap gap-2">
          <select value={session?.id || ""} onChange={(event) => open(event.target.value)} aria-label="Earlier bugs" className="field min-w-0 flex-1">
            <option value="">New bug</option>
            {sessions.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
          </select>
          {session && <button type="button" onClick={remove} aria-label="Delete this bug" className="btn btn-danger"><Trash2 size={16} /></button>}
        </div>
      )}

      {session?.attempts.map((attempt, index) => <Attempt key={`${session.id}-${index}`} attempt={attempt} number={index + 1} onOpen={onOpen} projectId={projectId} sessionId={session.id} github={github} />)}

      {full ? (
        <p className="text-sm text-slate-400">This bug has had its five attempts. Choose New bug to start again.</p>
      ) : (
        <form onSubmit={submit} className="panel p-4">
          <label className="block text-sm font-semibold text-white">
            {session ? "Still failing? Paste what happens now" : "Paste the error, stack trace or log"}
            <textarea value={error} onChange={(event) => setError(event.target.value)} required maxLength={30000} rows={7} className="field mt-2 w-full font-mono text-xs" placeholder={"TypeError: Cannot read properties of undefined\n    at total (src/lib/cart.js:4:17)"} />
          </label>
          <input value={expected} onChange={(event) => setExpected(event.target.value)} maxLength={1000} aria-label="What you expected" placeholder="What did you expect to happen? (optional)" className="field mt-2 w-full" />
          <button type="submit" disabled={working} className="btn btn-primary mt-3">
            <Bug size={15} />
            {working ? "Analysing..." : "Find the cause"}
          </button>
          <p className="mt-2 text-xs text-slate-500">The text and the related code are sent to our AI provider, Groq. Analysing does not run or change your code.</p>
        </form>
      )}
    </div>
  );
}
