import { useEffect, useState } from "react";
import { Copy, Download, Pencil, RefreshCw, Sparkles } from "lucide-react";
import toast from "react-hot-toast";

import Markdown from "../Markdown";
import { generateDocument, getDocument, listDocuments, saveDocument } from "../../services/projects.api";

const message = (error, fallback) => error.response?.data?.message || fallback;
const FILE_NAMES = { overview: "README.md", onboarding: "ONBOARDING.md", api: "API.md", reference: "REFERENCE.md" };

// One document: read it, edit it, take it away.
function Page({ projectId, info, indexedAt, onChanged }) {
  const { kind, usesAi } = info;
  const [page, setPage] = useState(null);
  const [loading, setLoading] = useState(info.written);
  const [draft, setDraft] = useState(null);
  const [working, setWorking] = useState(false);
  const [confirming, setConfirming] = useState(false);

  // Read again after an upload or sync, so the list of changed files is current.
  useEffect(() => {
    if (!info.written) return;
    getDocument(projectId, kind)
      .then(({ data }) => setPage(data.document))
      .catch((error) => toast.error(message(error, "Could not load the document")))
      .finally(() => setLoading(false));
  }, [projectId, kind, indexedAt, info.written]);

  const write = async () => {
    // Writing again replaces your edits, so that takes a second click.
    if (page?.edited && !confirming) return setConfirming(true);
    try {
      setWorking(true);
      const { data } = await generateDocument(projectId, kind);
      setPage(data.document);
      setDraft(null);
      onChanged();
    } catch (error) {
      toast.error(message(error, "Could not write the document"));
    } finally {
      setWorking(false);
      setConfirming(false);
    }
  };

  const save = async () => {
    try {
      const { data } = await saveDocument(projectId, kind, draft);
      setPage(data.document);
      setDraft(null);
      toast.success("Saved");
    } catch (error) {
      toast.error(message(error, "Could not save"));
    }
  };

  const copy = () =>
    navigator.clipboard.writeText(page.content).then(() => toast.success("Copied")).catch(() => toast.error("Could not copy"));

  const download = () => {
    const address = URL.createObjectURL(new Blob([page.content], { type: "text/markdown" }));
    const anchor = document.createElement("a");
    anchor.href = address;
    anchor.download = FILE_NAMES[kind];
    anchor.click();
    URL.revokeObjectURL(address);
  };

  if (loading) return <p role="status" className="panel p-6 text-sm text-slate-400">Loading...</p>;

  return (
    <div className="panel p-4">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={write} disabled={working} className="btn btn-primary">
          {page ? <RefreshCw size={15} /> : <Sparkles size={15} />}
          {working ? "Writing..." : confirming ? "Confirm: replace your edits" : page ? "Write again" : "Write it"}
        </button>
        {page && draft === null && (
          <>
            <button type="button" onClick={() => setDraft(page.content)} className="btn btn-secondary"><Pencil size={15} />Edit</button>
            <button type="button" onClick={copy} className="btn btn-secondary"><Copy size={15} />Copy</button>
            <button type="button" onClick={download} className="btn btn-secondary"><Download size={15} />Download</button>
          </>
        )}
        {draft !== null && (
          <>
            <button type="button" onClick={save} className="btn btn-primary">Save</button>
            <button type="button" onClick={() => setDraft(null)} className="btn btn-secondary">Cancel</button>
          </>
        )}
      </div>

      <p className="mt-2 text-xs text-slate-500">
        {usesAi
          ? "Written by AI from your file names, package details, routes and README, which are sent to Groq. Check it before you publish it."
          : "Built from your code, without AI."}
      </p>

      {page?.changedCount > 0 && (
        <details className="mt-3 text-sm text-amber-200">
          <summary className="cursor-pointer">{page.changedCount} {page.changedCount === 1 ? "file has" : "files have"} changed since this was written</summary>
          <ul className="mt-2 max-h-32 overflow-auto font-mono text-xs text-slate-400">
            {page.changedFiles.map((path) => <li key={path} className="break-all">{path}</li>)}
          </ul>
        </details>
      )}
      {page?.unconfirmed.length > 0 && (
        <p className="mt-3 text-sm text-amber-200">
          Some names are not in your code and are marked in the text: {page.unconfirmed.join(", ")}.
        </p>
      )}

      {draft !== null ? (
        <textarea value={draft} onChange={(event) => setDraft(event.target.value)} maxLength={180000} rows={22} aria-label="Document text" className="field mt-3 w-full font-mono text-xs" />
      ) : page ? (
        <div className="mt-3 max-h-[65dvh] overflow-auto break-words">
          <Markdown>{page.content}</Markdown>
        </div>
      ) : (
        <p className="mt-4 text-sm text-slate-400">Not written yet.</p>
      )}
    </div>
  );
}

export default function DocsPanel({ projectId, indexedAt }) {
  const [list, setList] = useState(null);
  const [kind, setKind] = useState("overview");
  const [error, setError] = useState("");

  const load = () =>
    listDocuments(projectId)
      .then(({ data }) => setList(data.documents))
      .catch((err) => setError(message(err, "Could not load the documents")));

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [indexedAt]);

  if (error) return <p role="alert" className="panel p-6 text-sm text-rose-200">{error}</p>;
  if (!list) return <p role="status" className="panel p-6 text-sm text-slate-400">Loading...</p>;

  return (
    <div>
      <div role="tablist" className="mb-3 flex flex-wrap gap-2">
        {list.map((item) => (
          <button key={item.kind} type="button" role="tab" aria-selected={kind === item.kind} onClick={() => setKind(item.kind)} className={`btn ${kind === item.kind ? "btn-primary" : "btn-secondary"}`}>
            {item.title}
            {item.changedCount > 0 && <span className="rounded-full bg-amber-500/20 px-1.5 text-xs text-amber-200">out of date</span>}
          </button>
        ))}
      </div>
      {/* All stay mounted, so an unsaved edit survives switching. */}
      {list.map((item) => (
        <div key={item.kind} className={kind === item.kind ? "" : "hidden"}>
          <Page projectId={projectId} info={item} indexedAt={indexedAt} onChanged={load} />
        </div>
      ))}
    </div>
  );
}
