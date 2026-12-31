import { useEffect, useRef, useState } from "react";
import Editor from "@monaco-editor/react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Code2, Upload } from "lucide-react";
import toast from "react-hot-toast";

import FileTree from "../components/projects/FileTree";
import MainLayout from "../layouts/MainLayout";
import { getFile, getProject, getTree, listProjects, uploadArchive } from "../services/projects.api";
import { languageNames } from "../utils/detectLanguage";

// Keep in step with the server's limits.
const MAX_ZIP_BYTES = 25 * 1024 * 1024;
const MAX_REVIEW_CHARS = 14000;

const message = (error, fallback) => error.response?.data?.message || fallback;

function ImportSummary({ summary }) {
  const { added, changed, unchanged, removed, skipped } = summary;

  return (
    <details className="panel mt-3 px-4 py-3 text-sm text-slate-300">
      <summary className="cursor-pointer">
        Last upload: {added} added, {changed} changed, {unchanged} unchanged, {removed} removed, {skipped.count} left out
      </summary>
      {skipped.count > 0 && (
        <div className="mt-3">
          <p className="text-slate-400">
            {Object.entries(skipped.reasons).map(([reason, count]) => `${reason}: ${count}`).join(" · ")}
          </p>
          <ul className="mt-2 max-h-40 overflow-auto font-mono text-xs text-slate-500">
            {skipped.samples.map((item) => (
              <li key={item.path} className="break-all">{item.path} ({item.reason})</li>
            ))}
          </ul>
        </div>
      )}
    </details>
  );
}

function ProjectView({ id }) {
  const navigate = useNavigate();
  const [project, setProject] = useState(null);
  const [others, setOthers] = useState([]);
  const [files, setFiles] = useState([]);
  const [file, setFile] = useState(null);
  const [selected, setSelected] = useState("");
  const [sending, setSending] = useState(null);
  const [error, setError] = useState("");
  // Numbers each file request, so a slow reply to an earlier click is ignored.
  const latest = useRef(0);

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

  const open = async (path) => {
    const run = ++latest.current;
    setSelected(path);
    try {
      const { data } = await getFile(id, path);
      if (run === latest.current) setFile(data.file);
    } catch (err) {
      if (run === latest.current) toast.error(message(err, "Could not open the file"));
    }
  };

  const upload = async (event) => {
    const zip = event.target.files[0];
    // Lets the same file be chosen again.
    event.target.value = "";
    if (!zip) return;
    if (zip.size > MAX_ZIP_BYTES) return toast.error("The ZIP must be at most 25 MB");

    try {
      setSending(0);
      await uploadArchive(id, zip, setSending);
      // What was open may have changed or gone.
      setFile(null);
      setSelected("");
      await refresh();
    } catch (err) {
      toast.error(message(err, "Upload failed"));
    } finally {
      setSending(null);
    }
  };

  if (error) {
    return (
      <MainLayout>
        <p className="text-slate-400">{error}</p>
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
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Link to="/projects" aria-label="All projects" className="btn btn-secondary px-2"><ArrowLeft size={16} /></Link>
        <select value={id} onChange={(event) => navigate(`/projects/${event.target.value}`)} aria-label="Project" className="field w-auto max-w-full">
          {others.length ? (
            others.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)
          ) : (
            <option value={id}>{project?.name || "Project"}</option>
          )}
        </select>
        <label className={`btn btn-primary ml-auto ${busy || sending !== null || !project ? "pointer-events-none opacity-55" : ""}`}>
          <Upload size={16} />
          {sending !== null ? `Uploading ${sending}%` : files.length ? "Upload new ZIP" : "Upload ZIP"}
          <input type="file" accept=".zip" onChange={upload} disabled={busy || sending !== null || !project} className="sr-only" />
        </label>
      </div>

      {busy && (
        <div role="status" className="panel mb-3 px-4 py-3 text-sm text-slate-300">
          {project.indexStatus === "queued" ? "Waiting to start..." : `Processing ${project.progress}%`}
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
            <div className="h-full bg-violet-500 transition-all" style={{ width: `${project.progress}%` }} />
          </div>
        </div>
      )}
      {project?.indexStatus === "failed" && (
        <p role="alert" className="mb-3 rounded-xl border border-rose-400/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
          {project.error}
          {files.length > 0 && " The files from your earlier upload are still here."}
        </p>
      )}

      {files.length === 0 ? (
        !busy && (
          <div className="panel p-12 text-center text-sm text-slate-400">
            Upload a ZIP of your project (25 MB at most). Dependencies, build output, binaries and secret files are left out.
          </div>
        )
      ) : (
        <div className="grid gap-3 lg:h-[calc(100dvh-190px)] lg:grid-cols-[300px_minmax(0,1fr)]">
          <section aria-label="Files" className="panel flex max-h-80 min-h-0 flex-col overflow-hidden lg:max-h-none">
            <FileTree files={files} selected={selected} onSelect={open} />
          </section>

          <section aria-label="File contents" className="panel flex h-[70dvh] min-h-0 flex-col overflow-hidden lg:h-auto">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-4 py-2">
              <p className="min-w-0 break-all font-mono text-sm text-slate-300">{selected || "Choose a file"}</p>
              {shown && (
                <button
                  type="button"
                  onClick={() => navigate("/reviewer", { state: { code: shown.content, language: shown.language } })}
                  disabled={Boolean(reviewProblem)}
                  title={reviewProblem}
                  className="btn btn-secondary"
                >
                  <Code2 size={15} />
                  Review this file
                </button>
              )}
            </div>
            <div className="min-h-0 flex-1">
              {shown && (
                <Editor
                  height="100%"
                  theme="vs-dark"
                  path={shown.path}
                  language={shown.language}
                  value={shown.content}
                  options={{ readOnly: true, minimap: { enabled: false }, scrollBeyondLastLine: false, automaticLayout: true }}
                />
              )}
            </div>
          </section>
        </div>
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
