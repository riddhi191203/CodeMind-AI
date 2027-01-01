import { useEffect, useRef, useState } from "react";
import { Copy, Download, FileText, Pencil, RefreshCw, Sparkles } from "lucide-react";
import toast from "react-hot-toast";

import Markdown from "../Markdown";
import { generateDocument, getDocument, listDocuments, saveDocument } from "../../services/projects.api";

const message = (error, fallback) => error.response?.data?.message || fallback;
const FILE_NAMES = { overview: "README.md", onboarding: "ONBOARDING.md", api: "API.md", reference: "REFERENCE.md" };

const EMPTY = {
  overview: "What the project is, how it is laid out and how to run it.",
  onboarding: "Where a new developer should start reading.",
  api: "The routes found in your code and what handles them.",
  reference: "The files and what each one defines.",
};

const headings = (markdown) =>
  markdown
    .replace(/^(```|~~~)[\s\S]*?^\1/gm, "")
    .split("\n")
    .map((line) => /^(#{1,4})\s+(.+?)\s*#*$/.exec(line))
    .filter(Boolean)
    .map(([, marks, text]) => ({ level: marks.length, text: text.replace(/[`*_]|\]\([^)]*\)|\[/g, "") }));

// The headings of the shown document; choosing one scrolls to it.
function Contents({ markdown, container }) {
  const list = headings(markdown);
  if (list.length < 2) return null;

  const jump = (index) => container.current?.querySelectorAll("h2, h3, h4, h5")[index]?.scrollIntoView({ block: "start" });

  return (
    <nav aria-label="On this page" className="hidden w-52 shrink-0 self-start 2xl:block">
      <p className="mb-2 text-xs font-medium text-muted">On this page</p>
      <ul className="max-h-[65dvh] space-y-1 overflow-auto text-xs">
        {list.map((item, index) => (
          <li key={index} style={{ paddingLeft: (item.level - 1) * 10 }}>
            <button type="button" onClick={() => jump(index)} className="cursor-pointer text-left text-muted hover:text-fg">{item.text}</button>
          </li>
        ))}
      </ul>
    </nav>
  );
}

// One document: read it, edit it, take it away.
function Page({ projectId, info, indexedAt, onChanged }) {
  const { kind, usesAi } = info;
  const [page, setPage] = useState(null);
  const [loading, setLoading] = useState(info.written);
  const [draft, setDraft] = useState(null);
  const [working, setWorking] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const body = useRef(null);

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

  if (loading) return <p role="status" className="panel p-6 text-sm text-muted">Loading...</p>;

  return (
    <div className="panel p-4">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={write} disabled={working} className="btn btn-primary">
          {page ? <RefreshCw size={15} /> : <Sparkles size={15} />}
          {working ? "Generating..." : confirming ? "Confirm: replace your edits" : page ? "Regenerate" : "Generate"}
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

      {page?.generatedAt && <p className="mt-3 text-xs text-muted">Generated {new Date(page.generatedAt).toLocaleString()}{page.edited && " · edited by you"}</p>}
      <p className="mt-2 text-xs text-subtle">
        {usesAi
          ? "Written by AI from your file names, package details, routes and README, which are sent to Groq. Check it before you publish it."
          : "Built from your code, without AI."}
      </p>

      {page?.changedCount > 0 && (
        <details className="mt-3 text-sm text-warning">
          <summary className="cursor-pointer">{page.changedCount} {page.changedCount === 1 ? "file has" : "files have"} changed since this was written</summary>
          <ul className="mt-2 max-h-32 overflow-auto font-mono text-xs text-muted">
            {page.changedFiles.map((path) => <li key={path} className="break-all">{path}</li>)}
          </ul>
        </details>
      )}
      {page?.unconfirmed.length > 0 && (
        <p className="mt-3 text-sm text-warning">
          Some names are not in your code and are marked in the text: {page.unconfirmed.join(", ")}.
        </p>
      )}

      {draft !== null ? (
        <textarea value={draft} onChange={(event) => setDraft(event.target.value)} maxLength={180000} rows={22} aria-label="Document text" className="field mt-3 w-full font-mono text-xs" />
      ) : page ? (
        <div className="mt-3 flex gap-6 border-t border-line pt-3">
          <div ref={body} className="max-h-[65dvh] min-w-0 flex-1 overflow-auto break-words">
            <div className="max-w-3xl"><Markdown>{page.content}</Markdown></div>
          </div>
          <Contents markdown={page.content} container={body} />
        </div>
      ) : (
        <div className="mt-4 flex flex-col items-center gap-2 rounded-lg border border-dashed border-line-strong px-4 py-10 text-center">
          <FileText size={24} className="text-subtle" aria-hidden="true" />
          <p className="text-sm font-medium text-fg">No {info.title} yet</p>
          <p className="max-w-sm text-sm text-muted">{EMPTY[kind]} Press Generate to create it, then check it against your code.</p>
        </div>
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

  if (error) return <p role="alert" className="panel p-6 text-sm text-danger">{error}</p>;
  if (!list) return <p role="status" className="panel p-6 text-sm text-muted">Loading...</p>;

  return (
    <div className="md:flex md:items-start md:gap-3">
      <div role="tablist" aria-label="Documents" aria-orientation="vertical" className="panel mb-3 flex gap-1 overflow-x-auto p-2 md:mb-0 md:w-48 md:shrink-0 md:flex-col">
        {list.map((item) => (
          <button key={item.kind} type="button" role="tab" aria-selected={kind === item.kind} onClick={() => setKind(item.kind)} className={`flex shrink-0 cursor-pointer items-center justify-between gap-2 rounded-md px-3 py-2 text-left text-sm ${kind === item.kind ? "bg-accent-strong/15 text-fg" : "text-muted hover:bg-hover hover:text-fg"}`}>
            {item.title}
            {item.changedCount > 0 && <span className="rounded-full bg-warning/20 px-1.5 text-xs text-warning">out of date</span>}
          </button>
        ))}
      </div>
      {/* All stay mounted, so an unsaved edit survives switching. */}
      {list.map((item) => (
        <div key={item.kind} className={kind === item.kind ? "min-w-0 flex-1" : "hidden"}>
          <Page projectId={projectId} info={item} indexedAt={indexedAt} onChanged={load} />
        </div>
      ))}
    </div>
  );
}
