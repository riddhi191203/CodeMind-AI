import { lazy, Suspense, useEffect, useState } from "react";
import { Copy } from "lucide-react";
import toast from "react-hot-toast";

import { getArchitecture } from "../../services/projects.api";
import { folderOf, toMermaid, visibleFolders } from "../../utils/architecture";

// The graph library is only downloaded when the diagram is opened.
const ArchitectureGraph = lazy(() => import("./ArchitectureGraph"));

const link = "cursor-pointer break-all text-left font-mono text-xs text-accent hover:underline";

function FileList({ title, paths, onPick, empty }) {
  return (
    <div className="min-w-0">
      <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">{title} ({paths.length})</h4>
      {paths.length === 0 ? (
        <p className="text-xs text-subtle">{empty}</p>
      ) : (
        <ul className="space-y-1">
          {paths.map((path) => (
            <li key={path}><button type="button" onClick={() => onPick(path)} className={link}>{path}</button></li>
          ))}
        </ul>
      )}
    </div>
  );
}

// One file, what it imports and what imports it.
function Neighbours({ path, files, onPick, onOpen, onClose }) {
  const file = files.find((item) => item.path === path);
  if (!file) return null;
  const users = files.filter((item) => item.imports.includes(path)).map((item) => item.path);

  return (
    <section aria-label="File connections" className="panel mb-3 p-4">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <p className="min-w-0 flex-1 break-all font-mono text-sm text-fg">{path}</p>
        <button type="button" onClick={() => onOpen(path)} className="btn btn-secondary">Open file</button>
        <button type="button" onClick={onClose} className="btn btn-secondary">Close</button>
      </div>
      <div className="grid max-h-56 gap-4 overflow-auto sm:grid-cols-2">
        <FileList title="Imported by" paths={users} onPick={onPick} empty="No file in this project imports it." />
        <FileList title="Imports" paths={file.imports} onPick={onPick} empty="It imports no other file in this project." />
      </div>
    </section>
  );
}

function Ranking({ title, rows, value, unit, onPick }) {
  return (
    <div className="panel min-w-0 p-4">
      <h3 className="mb-3 text-sm font-semibold text-fg">{title}</h3>
      {rows.length === 0 ? (
        <p className="text-sm text-subtle">No imports between files.</p>
      ) : (
        <ol className="space-y-2">
          {rows.map((row) => (
            <li key={row.path} className="flex items-baseline justify-between gap-3">
              <button type="button" onClick={() => onPick(row.path)} className={link}>{row.path}</button>
              <span className="shrink-0 text-xs text-muted">{row[value]} {unit}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

export default function ArchitecturePanel({ projectId, onOpen }) {
  const [depth, setDepth] = useState(null);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [tab, setTab] = useState("diagram");
  const [folder, setFolder] = useState("");
  const [picked, setPicked] = useState("");

  useEffect(() => {
    let current = true;
    getArchitecture(projectId, depth)
      .then(({ data: reply }) => {
        if (current) setData(reply.architecture);
      })
      .catch((err) => {
        if (current) setError(err.response?.data?.message || "Could not analyse the project");
      });
    return () => {
      current = false;
    };
  }, [projectId, depth]);

  if (error) return <p role="alert" className="panel p-6 text-sm text-danger">{error}</p>;
  if (!data) return <p role="status" className="panel p-6 text-sm text-muted">Working out how the files connect...</p>;

  const { stats, cycles } = data;
  const graph = visibleFolders(data.folders);
  const inFolder = data.files.filter((file) => folderOf(file.path, data.depth) === folder).map((file) => file.path);

  const copy = () =>
    navigator.clipboard
      .writeText(toMermaid(graph))
      .then(() => toast.success("Diagram copied as Mermaid"))
      .catch(() => toast.error("Could not copy"));

  return (
    <div>
      <dl className="panel mb-3 grid grid-cols-3 divide-x divide-line">
        {[["Files", stats.files], ["Imports between them", stats.links], ["File cycles", stats.cycles]].map(([label, value]) => (
          <div key={label} className="px-3 py-2">
            <dt className="text-xs text-muted">{label}</dt>
            <dd className={`text-lg font-semibold ${label === "File cycles" && value ? "text-danger" : ""}`}>{value}</dd>
          </div>
        ))}
      </dl>
      <p className="mb-3 text-xs text-subtle">Imports are followed in JavaScript, TypeScript and Python ({stats.analyzed} of these files), including type-only and on-demand imports.</p>

      <div role="tablist" className="mb-3 flex flex-wrap gap-2">
        {[["diagram", "Diagram"], ["cycles", `Cycles (${stats.cycles})`], ["coupling", "Coupling"]].map(([key, label]) => (
          <button key={key} type="button" role="tab" aria-selected={tab === key} onClick={() => setTab(key)} className={`btn ${tab === key ? "btn-primary" : "btn-secondary"}`}>
            {label}
          </button>
        ))}
      </div>

      {picked && <Neighbours path={picked} files={data.files} onPick={setPicked} onOpen={onOpen} onClose={() => setPicked("")} />}

      {tab === "diagram" && (
        <>
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-2 text-sm text-muted">
              Folder detail
              <select value={data.depth} onChange={(event) => { setFolder(""); setDepth(Number(event.target.value)); }} className="field w-auto py-1">
                {Array.from({ length: data.maxDepth }, (_, i) => i + 1).map((level) => (
                  <option key={level} value={level}>{level} {level === 1 ? "level" : "levels"}</option>
                ))}
              </select>
            </label>
            <button type="button" onClick={copy} className="btn btn-secondary ml-auto"><Copy size={15} />Copy as Mermaid</button>
          </div>
          <Suspense fallback={<p role="status" className="panel p-6 text-sm text-muted">Loading the diagram...</p>}>
            <ArchitectureGraph graph={graph} selected={folder} onSelect={setFolder} />
          </Suspense>
          <p className="mt-2 text-xs text-subtle">
            An arrow points from a folder to one it imports. Colours are guessed from folder names. Red marks folders that import each other, which can happen even when no single files form a cycle. Choose a folder to list its files.
            {graph.hidden > 0 && ` ${graph.hidden} less connected folders are not drawn; lower the folder detail to include everything.`}
          </p>
          {folder && (
            <div className="panel mt-3 max-h-64 overflow-auto p-4">
              <FileList title={folder} paths={inFolder} onPick={setPicked} empty="No files." />
            </div>
          )}
        </>
      )}

      {tab === "cycles" &&
        (cycles.length === 0 ? (
          <p className="panel p-6 text-sm text-muted">No circular imports found.</p>
        ) : (
          <ul className="space-y-3">
            {cycles.map((cycle) => (
              <li key={cycle.files[0]} className="panel p-4">
                <h3 className="mb-2 text-sm font-semibold text-danger">{cycle.size} files depend on each other</h3>
                <p className="mb-2 flex flex-wrap items-center gap-x-2 text-xs text-subtle">
                  {cycle.loop.map((path) => (
                    <span key={path} className="flex items-center gap-2">
                      <button type="button" onClick={() => setPicked(path)} className={link}>{path}</button>
                      <span aria-hidden="true">→</span>
                    </span>
                  ))}
                  <span className="break-all font-mono">{cycle.loop[0]}</span>
                </p>
                {cycle.size > cycle.loop.length && (
                  <details className="text-sm text-muted">
                    <summary className="cursor-pointer">All files in this group</summary>
                    <ul className="mt-2 space-y-1">
                      {cycle.files.map((path) => <li key={path}><button type="button" onClick={() => setPicked(path)} className={link}>{path}</button></li>)}
                    </ul>
                  </details>
                )}
              </li>
            ))}
            {stats.cycles > cycles.length && <li className="text-sm text-subtle">Showing the {cycles.length} smallest of {stats.cycles}.</li>}
          </ul>
        ))}

      {tab === "coupling" && (
        <div className="grid gap-3 lg:grid-cols-2">
          <Ranking title="Most imported (a change here reaches furthest)" rows={data.mostUsed} value="usedBy" unit="importers" onPick={setPicked} />
          <Ranking title="Imports the most (depends on the most)" rows={data.mostImports} value="imports" unit="imports" onPick={setPicked} />
        </div>
      )}
    </div>
  );
}
