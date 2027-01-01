import { useEffect, useRef, useState } from "react";
import Editor from "@monaco-editor/react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft, Check, ChevronRight, Code2, Copy, FileCode, PanelLeft, PanelRight, RefreshCw, Sparkles, Upload, X } from "lucide-react";
import toast from "react-hot-toast";

import ArchitecturePanel from "../components/projects/ArchitecturePanel";
import AskPanel from "../components/projects/AskPanel";
import DebugPanel from "../components/projects/DebugPanel";
import DocsPanel from "../components/projects/DocsPanel";
import FileTree from "../components/projects/FileTree";
import PullsPanel from "../components/projects/PullsPanel";
import SearchPanel from "../components/projects/SearchPanel";
import TestsPanel from "../components/projects/TestsPanel";
import { useAsk } from "../components/projects/useAsk";
import PageHeader from "../components/ui/PageHeader";
import Resizer from "../components/ui/Resizer";
import Tabs from "../components/ui/Tabs";
import { useStored } from "../utils/useStored";
import MainLayout from "../layouts/MainLayout";
import { syncProject } from "../services/github.api";
import { getFile, getProject, getTree, listProjects, uploadArchive } from "../services/projects.api";
import { languageNames } from "../utils/detectLanguage";
import { fileIcon } from "../utils/fileIcons";
import { getEditorPrefs } from "../utils/editorPrefs";

// Keep in step with the server's limits.
const MAX_ZIP_BYTES = 25 * 1024 * 1024;
const MAX_REVIEW_CHARS = 14000;

const message = (error, fallback) => error.response?.data?.message || fallback;

function ImportSummary({ summary }) {
  const { added, changed, unchanged, removed, skipped } = summary;

  return (
    <details className="panel mt-3 px-4 py-3 text-sm text-fg">
      <summary className="cursor-pointer">
        Last upload: {added} added, {changed} changed, {unchanged} unchanged, {removed} removed, {skipped.count} left out
      </summary>
      {skipped.count > 0 && (
        <div className="mt-3">
          <p className="text-muted">
            {Object.entries(skipped.reasons).map(([reason, count]) => `${reason}: ${count}`).join(" · ")}
          </p>
          <ul className="mt-2 max-h-40 overflow-auto font-mono text-xs text-subtle">
            {skipped.samples.map((item) => (
              <li key={item.path} className="break-all">{item.path} ({item.reason})</li>
            ))}
          </ul>
        </div>
      )}
    </details>
  );
}

// The functions in the open file, and the files linked to it.
function FileOutline({ file, onJump, onOpen }) {
  const { symbols = [], imports = [], importedBy = [] } = file;
  if (!symbols.length && !imports.length && !importedBy.length) return null;

  const choose = (label, items, onChoose) =>
    items.length > 0 && (
      <select value="" onChange={(event) => onChoose(event.target.value)} aria-label={label} className="field w-auto max-w-48 py-1 text-xs">
        <option value="" disabled>{label} ({items.length})</option>
        {items.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
      </select>
    );

  return (
    <div className="flex flex-wrap gap-2 border-b border-line px-4 py-2">
      {choose("Symbols", symbols.map((symbol, index) => [index, `${symbol.name} (${symbol.kind})`]), (index) => onJump(symbols[index]))}
      {choose("Imports", imports.map((path) => [path, path]), onOpen)}
      {choose("Imported by", importedBy.map((path) => [path, path]), onOpen)}
    </div>
  );
}

function FileTabs({ paths, active, onOpen, onClose }) {
  return (
    <div className="flex shrink-0 overflow-x-auto border-b border-line bg-canvas" aria-label="Open files" role="group">
      {paths.map((path) => {
        const name = path.split("/").at(-1);
        const { Icon, color } = fileIcon(path);
        return (
          <div key={path} className={`flex shrink-0 items-center border-r border-line ${path === active ? "bg-surface shadow-[inset_0_2px_0_var(--color-accent)]" : ""}`}>
            <button type="button" onClick={() => onOpen(path)} aria-current={path === active ? "true" : undefined} title={path} className={`flex cursor-pointer items-center gap-1.5 py-2 pl-3 pr-1 text-xs ${path === active ? "text-fg" : "text-muted hover:text-fg"}`}>
              <Icon size={13} className={color} />
              {name}
            </button>
            <button type="button" onClick={() => onClose(path)} aria-label={`Close ${path}`} className="mr-1 cursor-pointer rounded p-1 text-subtle hover:bg-hover hover:text-fg">
              <X size={12} />
            </button>
          </div>
        );
      })}
    </div>
  );
}

const formatSize = (text) => {
  const bytes = new Blob([text]).size;
  return bytes < 1024 ? `${bytes} B` : `${(bytes / 1024).toFixed(1)} KB`;
};

function ProjectView({ id }) {
  const navigate = useNavigate();
  const wanted = useSearchParams()[0].get("view");
  const linked = ["debug", "tests", "docs", "pulls"].includes(wanted) ? wanted : "code";
  const [project, setProject] = useState(null);
  const [others, setOthers] = useState([]);
  const [files, setFiles] = useState([]);
  const [file, setFile] = useState(null);
  const [selected, setSelected] = useState("");
  const [sending, setSending] = useState(null);
  const [tabs, setTabs] = useState([]);
  const [copied, setCopied] = useState(false);
  // Files already fetched, so switching tabs is instant.
  const cache = useRef(new Map());
  const [error, setError] = useState("");
  // Numbers each file request, so a slow reply to an earlier click is ignored.
  const latest = useRef(0);
  // Which column shows on narrower screens, and what the left one lists.
  const [view, setView] = useState(wanted === "ask" ? "ask" : "files");
  const [browse, setBrowse] = useState("files");
  const [lines, setLines] = useState(null);
  const [editor, setEditor] = useState(null);
  const highlight = useRef(null);
  const chat = useAsk(id);
  // The side panes on wide screens. Ask starts open only where there is room for it.
  const [filesOpen, setFilesOpen] = useStored("codemind-files-open", true);
  const [askOpen, setAskOpen] = useStored("codemind-ask-open", window.innerWidth >= 1536);
  const [filesWidth, setFilesWidth] = useStored("codemind-files-width", 240);
  const [askWidth, setAskWidth] = useStored("codemind-ask-width", 360);
  // The code workspace, or the dependency view.
  const [mode, setMode] = useState(linked);
  // The documents are loaded on first use, then kept so edits aren't lost.
  const [docsOpened, setDocsOpened] = useState(linked === "docs");

  const busy = project?.indexStatus === "queued" || project?.indexStatus === "processing";

  const refresh = () =>
    getProject(id)
      .then(({ data }) => setProject(data.project))
      .catch((err) => setError(message(err, "Failed to load the project")));

  useEffect(() => {
    refresh();
    listProjects().then(({ data }) => setOthers(data.projects)).catch(() => {});
    // The component is remounted for another project.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Watch the background job until it finishes.
  useEffect(() => {
    if (!busy) return;
    const timer = setInterval(refresh, 2000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [busy]);

  useEffect(() => {
    if (!project?.indexedAt) return;
    getTree(id)
      .then(({ data }) => setFiles(data.files))
      .catch((err) => toast.error(message(err, "Failed to load the file list")));
  }, [id, project?.indexedAt]);

  // Opens a file, optionally marking the lines from a citation or search result.
  const open = async (path, range) => {
    const run = ++latest.current;
    setMode("code");
    setView("code");
    setLines(range ? { path, startLine: range.startLine, endLine: range.endLine } : null);
    setSelected(path);
    setCopied(false);
    setTabs((paths) => (paths.includes(path) ? paths : [...paths, path]));
    const saved = cache.current.get(path);
    if (saved) return setFile(saved);
    try {
      const { data } = await getFile(id, path);
      cache.current.set(path, data.file);
      if (run === latest.current) setFile(data.file);
    } catch (err) {
      if (run !== latest.current) return;
      toast.error(message(err, "Could not open the file"));
      setTabs((paths) => paths.filter((item) => item !== path));
      setSelected("");
    }
  };

  const close = (path) => {
    const index = tabs.indexOf(path);
    const rest = tabs.filter((item) => item !== path);
    setTabs(rest);
    if (path !== selected) return;
    const next = rest[Math.min(index, rest.length - 1)];
    if (next) return open(next);
    latest.current += 1;
    setSelected("");
    setFile(null);
  };

  // What was open may have changed or gone.
  const closeAll = () => {
    latest.current += 1;
    cache.current.clear();
    setTabs([]);
    setFile(null);
    setSelected("");
  };

  const copy = () =>
    navigator.clipboard
      .writeText(file.content)
      .then(() => setCopied(true))
      .catch(() => toast.error("Could not copy the file"));

  useEffect(() => {
    if (!editor) return;
    highlight.current?.clear();
    if (!lines || file?.path !== lines.path || selected !== lines.path) return;

    highlight.current = editor.createDecorationsCollection([
      {
        range: { startLineNumber: lines.startLine, startColumn: 1, endLineNumber: lines.endLine, endColumn: 1 },
        options: { isWholeLine: true, className: "cited-lines" },
      },
    ]);
    editor.revealLineInCenter(lines.startLine);
  }, [editor, file, selected, lines, view]);

  const explain = () => {
    setView("ask");
    setAskOpen(true);
    chat.ask(`Explain what ${selected} does and how its main parts work`, selected);
  };

  const upload = async (event) => {
    const zip = event.target.files[0];
    // Lets the same file be chosen again.
    event.target.value = "";
    if (!zip) return;
    if (zip.size > MAX_ZIP_BYTES) return toast.error("The ZIP must be at most 25 MB");

    try {
      setEditor(null);
      setSending(0);
      await uploadArchive(id, zip, setSending);
      closeAll();
      await refresh();
    } catch (err) {
      toast.error(message(err, "Upload failed"));
    } finally {
      setSending(null);
    }
  };

  const sync = async () => {
    try {
      await syncProject(id);
      setEditor(null);
      closeAll();
      await refresh();
    } catch (err) {
      toast.error(message(err, "Sync failed"));
    }
  };

  if (error) {
    return (
      <MainLayout>
        <p className="text-muted">{error}</p>
        <Link to="/projects" className="btn btn-secondary mt-4">Back to projects</Link>
      </MainLayout>
    );
  }

  const shown = file && file.path === selected ? file : null;
  const reviewProblem = !shown
    ? ""
    : !Object.hasOwn(languageNames, shown.language)
      ? "Code Review doesn't support this kind of file"
      : shown.content.length > MAX_REVIEW_CHARS
        ? "This file is too long to review (14,000 characters at most)"
        : "";

  return (
    <MainLayout>
      <PageHeader title={project?.name || "Project"} />

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Link to="/projects" aria-label="All projects" className="btn btn-secondary px-2"><ArrowLeft size={16} /></Link>
        <select value={id} onChange={(event) => navigate(`/projects/${event.target.value}`)} aria-label="Project" className="field w-auto min-w-28 max-w-56 flex-1 sm:flex-none">
          {others.length ? (
            others.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)
          ) : (
            <option value={id}>{project?.name || "Project"}</option>
          )}
        </select>
        {project && !busy && (
          <span className={`flex items-center gap-1.5 text-xs ${project.indexStatus === "failed" ? "text-danger" : "text-muted"}`}>
            <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${project.indexStatus === "ready" ? "bg-success" : project.indexStatus === "failed" ? "bg-danger" : "bg-subtle"}`} />
            {project.indexStatus === "ready" ? `Ready · ${files.length} files` : project.indexStatus === "failed" ? "Import failed" : "No files yet"}
          </span>
        )}
        {files.length > 0 && (
          <div className="order-last w-full min-w-0 lg:order-none lg:w-auto">
            <Tabs
              label="Project view"
              value={mode}
              onChange={(key) => {
                setMode(key);
                if (key === "docs") setDocsOpened(true);
              }}
              tabs={[["code", "Workspace"], ["debug", "Debug"], ["tests", "Tests"], ["architecture", "Architecture"], ["docs", "Docs"], ...(project?.source === "github" ? [["pulls", "Pull requests"]] : [])]}
            />
          </div>
        )}
        {project?.source === "github" ? (
          <div className="ml-auto flex flex-wrap items-center gap-3">
            <span title={project.indexedAt ? `Last synced ${new Date(project.indexedAt).toLocaleString()}` : undefined} className="break-all font-mono text-xs text-muted">
              {project.github.fullName} · {project.github.branch}
              {project.github.lastSha && ` · ${project.github.lastSha.slice(0, 7)}`}
            </span>
            <button type="button" onClick={sync} disabled={busy} className="btn btn-primary">
              <RefreshCw size={16} />
              Sync
            </button>
          </div>
        ) : (
          <label className={`btn btn-primary ml-auto ${busy || sending !== null || !project ? "pointer-events-none opacity-55" : ""}`}>
            <Upload size={16} />
            {sending !== null ? `Uploading ${sending}%` : files.length ? "Upload new ZIP" : "Upload ZIP"}
            <input type="file" accept=".zip" onChange={upload} disabled={busy || sending !== null || !project} className="sr-only" />
          </label>
        )}
      </div>

      {busy && (
        <div role="status" className="panel mb-3 px-4 py-3 text-sm text-fg">
          {project.indexStatus === "queued" ? "Waiting to start..." : `Processing ${project.progress}%`}
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-line">
            <div className="h-full bg-accent-strong transition-all" style={{ width: `${project.progress}%` }} />
          </div>
        </div>
      )}
      {project?.indexStatus === "failed" && (
        <p role="alert" className="mb-3 rounded-xl border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger">
          {project.error}
          {files.length > 0 && " The files from your earlier upload are still here."}
        </p>
      )}

      {files.length === 0 ? (
        !busy && (
          <div className="panel p-12 text-center text-sm text-muted">
            {project?.source === "github" ? "Press Sync to fetch the repository." : "Upload a ZIP of your project (25 MB at most)."} Dependencies, build output, binaries and secret files are left out. When you ask a question or use Explain, the relevant parts of your code are sent to our AI provider, Groq.
          </div>
        )
      ) : (
        <>
        {/* Rebuilt after each upload, since the imports may have changed. */}
        {mode === "architecture" && <ArchitecturePanel key={project?.indexedAt} projectId={id} onOpen={open} />}
        {mode === "pulls" && <PullsPanel projectId={id} />}
        {mode === "tests" && <TestsPanel projectId={id} github={project?.source === "github"} indexedAt={project?.indexedAt} onOpen={open} />}
        {docsOpened && (
          <div className={mode === "docs" ? "" : "hidden"}>
            <DocsPanel projectId={id} indexedAt={project?.indexedAt} />
          </div>
        )}
        {/* Kept while another view shows, so a pasted log isn't lost. */}
        <div className={mode === "debug" ? "" : "hidden"}>
          <DebugPanel projectId={id} github={project?.source === "github"} onOpen={open} />
        </div>

        {/* Hidden rather than removed, so the editor and chat keep their state. */}
        <div className={mode === "code" ? "" : "hidden"}>
        <div role="tablist" className="mb-3 grid grid-cols-3 gap-2 xl:hidden">
          {[["files", "Files"], ["code", "Code"], ["ask", "Ask"]].map(([key, label]) => (
            <button key={key} type="button" role="tab" aria-selected={view === key} onClick={() => setView(key)} className={`btn ${view === key ? "btn-primary" : "btn-secondary"}`}>
              {label}
            </button>
          ))}
        </div>

        <div
          style={{ "--files": `${filesWidth}px`, "--ask": `${askWidth}px` }}
          className="h-[calc(100dvh-216px)] min-h-[420px] xl:flex xl:h-[calc(100dvh-132px)]"
        >
          <section aria-label="Files" className={`panel h-full min-h-0 flex-col overflow-hidden xl:w-[var(--files)] xl:shrink-0 ${filesOpen ? "xl:flex" : "xl:hidden"} ${view === "files" ? "flex" : "hidden"}`}>
            <div className="grid grid-cols-2 border-b border-line text-sm">
              {[["files", "Files"], ["search", "Search"]].map(([key, label]) => (
                <button key={key} type="button" aria-pressed={browse === key} onClick={() => setBrowse(key)} className={`cursor-pointer py-2 ${browse === key ? "bg-accent-strong/15 text-fg" : "text-muted"}`}>
                  {label}
                </button>
              ))}
            </div>
            {/* Both stay mounted, so open folders and results are kept. */}
            <div className={browse === "files" ? "flex min-h-0 flex-1 flex-col" : "hidden"}>
              <FileTree files={files} selected={selected} onSelect={open} />
            </div>
            <div className={browse === "search" ? "flex min-h-0 flex-1 flex-col" : "hidden"}>
              <SearchPanel projectId={id} onOpen={open} />
            </div>
          </section>

          {filesOpen && <Resizer label="Resize the file list" edge="left" width={filesWidth} onChange={setFilesWidth} min={180} max={420} className="hidden xl:flex" />}

          <section aria-label="File contents" className={`panel h-full min-h-0 min-w-0 flex-col overflow-hidden xl:flex xl:flex-1 ${view === "code" ? "flex" : "hidden"}`}>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-2">
              <button type="button" onClick={() => setFilesOpen(!filesOpen)} aria-pressed={filesOpen} aria-label="File list" className="btn btn-secondary hidden px-2 xl:inline-flex">
                <PanelLeft size={15} />
              </button>
              <nav aria-label="File path" className="mr-auto min-w-0 font-mono text-xs">
                <ol className="flex flex-wrap items-center gap-1">
                  {selected ? (
                    selected.split("/").map((part, index, parts) => (
                      <li key={index} className={`flex items-center gap-1 ${index === parts.length - 1 ? "text-fg" : "text-muted"}`}>
                        {index > 0 && <ChevronRight size={12} className="text-subtle" aria-hidden="true" />}
                        <span className="break-all">{part}</span>
                      </li>
                    ))
                  ) : (
                    <li className="text-muted">No file open</li>
                  )}
                </ol>
              </nav>
              {shown && (
                <div className="flex flex-wrap gap-2">
                <button type="button" onClick={copy} aria-label="Copy file" title="Copy file" className="btn btn-secondary px-2">
                  {copied ? <Check size={15} className="text-success" /> : <Copy size={15} />}
                </button>
                <button type="button" onClick={explain} disabled={busy || chat.asking} className="btn btn-secondary">
                  <Sparkles size={15} />
                  Explain
                </button>
                <button
                  type="button"
                  onClick={() => navigate("/reviewer", { state: { code: shown.content, language: shown.language } })}
                  disabled={Boolean(reviewProblem)}
                  title={reviewProblem}
                  className="btn btn-secondary"
                >
                  <Code2 size={15} />
                  Review
                </button>
                </div>
              )}
              <button type="button" onClick={() => setAskOpen(!askOpen)} aria-pressed={askOpen} aria-label="Ask panel" className="btn btn-secondary hidden px-2 xl:inline-flex">
                <PanelRight size={15} />
              </button>
            </div>
            {tabs.length > 0 && <FileTabs paths={tabs} active={selected} onOpen={open} onClose={close} />}
            {shown && <FileOutline file={shown} onJump={(symbol) => open(shown.path, symbol)} onOpen={open} />}
            <div className="min-h-0 flex-1">
              {!selected && (
                <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center">
                  <FileCode size={28} className="text-subtle" />
                  <p className="text-sm font-medium text-fg">Open a file to read it</p>
                  <p className="max-w-xs text-sm text-muted">Pick one in the file list, search the code, or ask a question and follow a citation.</p>
                </div>
              )}
              {shown && (
                <Editor
                  height="100%"
                  theme={getEditorPrefs().theme}
                  path={shown.path}
                  onMount={setEditor}
                  language={shown.language}
                  value={shown.content}
                  options={{ ...getEditorPrefs(), readOnly: true, minimap: { enabled: false }, scrollBeyondLastLine: false, automaticLayout: true }}
                />
              )}
            </div>
            {shown && (
              <dl className="flex shrink-0 gap-4 border-t border-line px-4 py-1 text-xs text-subtle">
                <div><dt className="sr-only">Language</dt><dd>{languageNames[shown.language] || shown.language}</dd></div>
                <div><dt className="sr-only">Lines</dt><dd>{shown.content.split("\n").length} lines</dd></div>
                <div><dt className="sr-only">Size</dt><dd>{formatSize(shown.content)}</dd></div>
                <div className="ml-auto"><dt className="sr-only">Mode</dt><dd>Read only</dd></div>
              </dl>
            )}
          </section>

          {askOpen && <Resizer label="Resize the ask panel" edge="right" width={askWidth} onChange={setAskWidth} min={280} max={640} className="hidden xl:flex" />}

          <section aria-label="Ask about the code" className={`panel h-full min-h-0 flex-col overflow-hidden xl:w-[var(--ask)] xl:shrink-0 ${askOpen ? "xl:flex" : "xl:hidden"} ${view === "ask" ? "flex" : "hidden"}`}>
            <AskPanel chat={chat} currentPath={selected} disabled={busy} onOpen={open} />
          </section>
        </div>
        </div>
        </>
      )}

      {project?.lastImport && <ImportSummary summary={project.lastImport} />}
    </MainLayout>
  );
}

// A fresh view for each project, so nothing carries over between them.
function Project() {
  const { id } = useParams();
  return <ProjectView key={id} id={id} />;
}

export default Project;
