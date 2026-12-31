import { useEffect, useRef, useState } from "react";
import { Copy, Download, FlaskConical, Wrench } from "lucide-react";
import toast from "react-hot-toast";

import TestRunner from "./TestRunner";
import { fixTest } from "../../services/runs.api";
import { getTestTarget, listTestTargets, writeTests } from "../../services/projects.api";

const message = (error, fallback) => error.response?.data?.message || fallback;
const MARK = { true: ["✓", "text-emerald-300"], false: ["✗", "text-rose-300"], null: ["–", "text-slate-500"] };

// Only these can be run for you; the rest are copied or downloaded.
const RUNNABLE = ["node:test", "Jest", "Vitest", "Mocha", "pytest", "unittest"];

function Draft({ draft, projectId, path, github, onFixed }) {
  const [run, setRun] = useState(null);
  const [fixing, setFixing] = useState(false);
  // Set when the failure is the code's, not the test's.
  const [blame, setBlame] = useState("");

  const fix = async () => {
    try {
      setFixing(true);
      const { data } = await fixTest(projectId, path);
      if (data.fault === "code") return setBlame(data.explanation);
      toast.success("Test changed. Read it, then run it again.");
      onFixed(data.draft);
    } catch (error) {
      toast.error(message(error, "Could not fix the test"));
    } finally {
      setFixing(false);
    }
  };
  const canRun = github && RUNNABLE.includes(draft.framework);
  const ran = run?.status === "done" && run.outcome !== "error";
  const name = draft.testPath.split("/").at(-1);
  const copy = () => navigator.clipboard.writeText(draft.code).then(() => toast.success("Copied")).catch(() => toast.error("Could not copy"));

  const download = () => {
    const address = URL.createObjectURL(new Blob([draft.code], { type: "text/plain" }));
    const anchor = document.createElement("a");
    anchor.href = address;
    anchor.download = name;
    anchor.click();
    URL.revokeObjectURL(address);
  };

  return (
    <section aria-label="Written tests" className="mt-4">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="min-w-0 break-all font-mono text-sm text-white">{draft.testPath}</h3>
        <span className={`rounded-full border px-2 py-0.5 text-xs ${ran && run.outcome === "passed" ? "border-emerald-400/40 bg-emerald-500/10 text-emerald-200" : "border-amber-400/40 bg-amber-500/10 text-amber-200"}`}>
          {ran ? (run.outcome === "passed" ? "Passed on GitHub" : "Failed on GitHub") : "Not run"}
        </span>
      </div>
      {draft.outOfDate && <p role="status" className="mt-2 text-sm text-amber-200">The source file has changed since these were written.</p>}
      <ul className="mt-2 space-y-1 text-sm">
        {draft.checks.map((check) => (
          <li key={check.text} className="flex gap-2 text-slate-300">
            <span aria-label={check.ok === false ? "problem" : check.ok ? "passed check" : "not checked"} className={MARK[check.ok][1]}>{MARK[check.ok][0]}</span>
            <span className="break-words">{check.text}</span>
          </li>
        ))}
      </ul>
      <pre className="mt-3 max-h-[55dvh] overflow-auto rounded-lg bg-black/40 p-3 font-mono text-xs text-slate-200">{draft.code}</pre>
      {draft.notes && <p className="mt-3 whitespace-pre-wrap break-words text-sm text-slate-400">{draft.notes}</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={copy} className="btn btn-secondary"><Copy size={15} />Copy</button>
        <button type="button" onClick={download} className="btn btn-secondary"><Download size={15} />Download</button>
      </div>
      {canRun && (
        <TestRunner projectId={projectId} request={{ kind: "tests", path, testPath: draft.testPath }} since={draft.createdAt} label="Run on GitHub" onResult={setRun} />
      )}
      {canRun && run?.outcome === "failed" && (
        <div className="mt-3">
          <button type="button" onClick={fix} disabled={fixing} className="btn btn-secondary">
            <Wrench size={15} />
            {fixing ? "Looking at the failure..." : "Fix this test"}
          </button>
          <p className="mt-2 text-xs text-slate-500">Sends the test, the file and the output to Groq, and uses one AI request.</p>
          {blame && (
            <p role="status" className="mt-2 whitespace-pre-wrap break-words rounded-lg border border-amber-400/30 bg-amber-500/10 p-3 text-sm text-amber-100">
              The test looks right and your code looks wrong, so the test was left as it is. {blame}
            </p>
          )}
        </div>
      )}
      {!github && <p className="mt-3 text-xs text-slate-500">To run tests from here, import the project from GitHub.</p>}
    </section>
  );
}

export default function TestsPanel({ projectId, github, indexedAt, onOpen }) {
  const [files, setFiles] = useState(null);
  const [filter, setFilter] = useState("");
  const [path, setPath] = useState("");
  const [data, setData] = useState(null);
  const [picked, setPicked] = useState([]);
  const [working, setWorking] = useState(false);
  // A slow reply about an earlier file is ignored.
  const latest = useRef(0);

  const load = () =>
    listTestTargets(projectId)
      .then(({ data: reply }) => setFiles(reply.files))
      .catch((error) => {
        setFiles([]);
        toast.error(message(error, "Could not list the files"));
      });

  const open = async (next) => {
    const run = ++latest.current;
    setPath(next);
    setData(null);
    setPicked([]);
    if (!next) return;
    try {
      const { data: reply } = await getTestTarget(projectId, next);
      if (run === latest.current) {
        setData(reply);
        setPicked(reply.draft?.functions || []);
      }
    } catch (error) {
      if (run === latest.current) toast.error(message(error, "Could not read the file"));
    }
  };

  // Again after an upload or sync: the source and its tests may no longer match.
  useEffect(() => {
    load();
    if (!path) return;
    const run = ++latest.current;
    getTestTarget(projectId, path)
      .then(({ data: reply }) => {
        if (run === latest.current) setData(reply);
      })
      .catch(() => {
        // The file is gone.
        if (run === latest.current) {
          setPath("");
          setData(null);
        }
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [indexedAt]);

  const write = async () => {
    const run = latest.current;
    try {
      setWorking(true);
      const { data: reply } = await writeTests(projectId, { path, functions: picked });
      if (run === latest.current) setData((old) => ({ ...old, draft: reply.draft }));
      load();
    } catch (error) {
      toast.error(message(error, "Could not write the tests"));
    } finally {
      setWorking(false);
    }
  };

  if (!files) return <p role="status" className="panel p-6 text-sm text-slate-400">Loading...</p>;
  if (!files.length) return <p className="panel p-6 text-sm text-slate-400">No functions to test were found in JavaScript, TypeScript, Python, Go, Java, Rust or PHP files.</p>;

  const shown = files.filter((file) => file.path.toLowerCase().includes(filter.toLowerCase()) || file.path === path);
  const target = data?.target;

  return (
    <div className="panel p-4">
      <div className="flex flex-wrap gap-2">
        <input value={filter} onChange={(event) => setFilter(event.target.value)} placeholder="Filter files" aria-label="Filter files" className="field w-44" />
        <select value={path} onChange={(event) => open(event.target.value)} aria-label="File to test" className="field min-w-0 flex-1 basis-60">
          <option value="">Choose a file to test ({shown.length})</option>
          {shown.map((file) => (
            <option key={file.path} value={file.path}>
              {file.path}{file.outOfDate ? " (tests out of date)" : file.written ? " (tests written)" : ""}
            </option>
          ))}
        </select>
      </div>

      {path && !target && <p role="status" className="mt-4 text-sm text-slate-400">Reading the file...</p>}

      {target && (
        <>
          <p className="mt-3 text-sm text-slate-400">
            {target.frameworkFound ? `Uses ${target.framework}, found in your project.` : `No test framework found, so ${target.framework} is suggested.`}
            {" "}New file: <span className="break-all font-mono text-xs text-slate-300">{target.testPath}</span>.
            {target.example && ` Follows the style of ${target.example}.`}
          </p>
          <fieldset className="mt-3">
            <legend className="text-sm text-slate-300">
              {target.needsChoice ? "This file is long: choose which functions to test." : "Tick functions to test only those."}
            </legend>
            <div className="mt-2 flex max-h-40 flex-wrap gap-x-4 gap-y-1 overflow-auto">
              {target.functions.map((name) => (
                <label key={name} className="flex items-center gap-1.5 font-mono text-xs text-slate-300">
                  <input type="checkbox" checked={picked.includes(name)} onChange={() => setPicked((all) => (all.includes(name) ? all.filter((item) => item !== name) : [...all, name]))} />
                  {name}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={write} disabled={working || (target.needsChoice && !picked.length)} className="btn btn-primary">
              <FlaskConical size={15} />
              {working ? "Writing..." : data.draft ? "Write again" : "Write tests"}
            </button>
            <button type="button" onClick={() => onOpen(target.path)} className="btn btn-secondary">Open file</button>
          </div>
          <p className="mt-2 text-xs text-slate-500">The code and an example test are sent to our AI provider, Groq. Check any test that fails, since its expected value may be wrong.</p>
          {data.draft && <Draft key={`${path}-${data.draft.createdAt}`} draft={data.draft} projectId={projectId} path={path} github={github} onFixed={(draft) => setData((old) => ({ ...old, draft }))} />}
        </>
      )}
    </div>
  );
}
