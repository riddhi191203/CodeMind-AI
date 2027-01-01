import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Braces, Code2, Copy, Eye, LayoutGrid, List, Pencil, Plus, Search, SquareTerminal, Trash2 } from "lucide-react";
import toast from "react-hot-toast";

import Dialog from "../components/ui/Dialog";
import PageHeader from "../components/ui/PageHeader";
import EmptyState from "../components/ui/EmptyState";
import ErrorState from "../components/ui/ErrorState";
import Skeleton from "../components/ui/Skeleton";
import MainLayout from "../layouts/MainLayout";
import { deleteSnippet, getSnippet, listSnippets, updateSnippet } from "../services/workspace.api";
import { languageNames } from "../utils/detectLanguage";
import { fileIcon } from "../utils/fileIcons";
import { useStored } from "../utils/useStored";

const message = (error, fallback) => error.response?.data?.message || fallback;
const extensions = { javascript: "js", typescript: "ts", python: "py", java: "java", cpp: "cpp", c: "c", go: "go", rust: "rs", php: "php" };

const sorts = {
  updated: ["Last updated", (a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt))],
  title: ["Title", (a, b) => a.title.localeCompare(b.title)],
};

function Snippets() {
  const navigate = useNavigate();
  // Filled in when a snippet is chosen in the command palette.
  const asked = useLocation().state?.query || "";
  const [snippets, setSnippets] = useState(null);
  const [limit, setLimit] = useState(0);
  const [loadError, setLoadError] = useState("");
  const [query, setQuery] = useState(asked);
  const [seen, setSeen] = useState(asked);
  const [language, setLanguage] = useState("");
  const [sort, setSort] = useStored("codemind-snippets-sort", "updated");
  const [grid, setGrid] = useStored("codemind-snippets-grid", false);
  const [preview, setPreview] = useState(null);
  const [pending, setPending] = useState(null);
  const [title, setTitle] = useState("");
  const [saving, setSaving] = useState(false);

  // Choosing another snippet while already here updates the search.
  if (asked !== seen) {
    setSeen(asked);
    setQuery(asked);
  }

  const load = () =>
    listSnippets()
      .then(({ data }) => {
        setLoadError("");
        setSnippets(data.snippets);
        setLimit(data.limit);
      })
      .catch((error) => setLoadError(message(error, "Failed to load snippets")));

  useEffect(() => {
    load();
  }, []);

  // The list has no code, so it is fetched when a snippet is used.
  const withSnippet = async (id, action) => {
    try {
      const { data } = await getSnippet(id);
      await action(data.snippet);
    } catch (error) {
      toast.error(message(error, "Could not open the snippet"));
    }
  };

  const copy = (id) =>
    withSnippet(id, async (snippet) => {
      await navigator.clipboard.writeText(snippet.code);
      toast.success("Code copied");
    });

  const ask = (type, item) => {
    setTitle(item.title);
    setPending({ type, item });
  };

  const confirm = async (event) => {
    event.preventDefault();
    const { type, item } = pending;
    try {
      setSaving(true);
      if (type === "delete") {
        await deleteSnippet(item.id);
        setSnippets((items) => items.filter((other) => other.id !== item.id));
        toast.success("Snippet deleted");
      } else {
        // The server replaces the whole snippet, so its code is sent back unchanged.
        const { data } = await getSnippet(item.id);
        const saved = await updateSnippet(item.id, { title, language: data.snippet.language, code: data.snippet.code });
        setSnippets((items) => items.map((other) => (other.id === item.id ? { ...other, title: saved.data.snippet.title } : other)));
        toast.success("Snippet renamed");
      }
      setPending(null);
    } catch (error) {
      toast.error(message(error, type === "delete" ? "Delete failed" : "Rename failed"));
    } finally {
      setSaving(false);
    }
  };

  const languages = [...new Set(snippets?.map((item) => item.language))];
  const wanted = query.trim().toLowerCase();
  const shown = snippets
    ?.filter((item) => item.title.toLowerCase().includes(wanted) && (!language || item.language === language))
    .sort((sorts[sort] || sorts.updated)[1]);

  return (
    <MainLayout>
      <PageHeader title="Snippets" subtitle={limit && snippets ? `Code you saved from the editor. ${snippets.length} of ${limit} used.` : "Code you saved from the editor."}>
        <Link to="/editor" className="btn btn-primary">
          <Plus size={16} />
          New snippet
        </Link>
      </PageHeader>

      {loadError ? (
        <ErrorState>{loadError}. Refresh to try again.</ErrorState>
      ) : !snippets ? (
        <Skeleton />
      ) : snippets.length === 0 ? (
        <EmptyState icon={Braces} title="No snippets yet">Write code in the editor and press Save snippet.</EmptyState>
      ) : (
        <>
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <div className="relative min-w-0 flex-1 basis-56">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-subtle" />
              <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search by title" aria-label="Search snippets" className="field pl-9" />
            </div>
            <select value={language} onChange={(event) => setLanguage(event.target.value)} aria-label="Filter by language" className="field w-auto">
              <option value="">All languages</option>
              {languages.map((id) => <option key={id} value={id}>{languageNames[id] || id}</option>)}
            </select>
            <select value={sort} onChange={(event) => setSort(event.target.value)} aria-label="Sort snippets" className="field w-auto">
              {Object.entries(sorts).map(([key, [label]]) => <option key={key} value={key}>{label}</option>)}
            </select>
            <div role="group" aria-label="Layout" className="flex gap-1">
              {[[false, List, "List"], [true, LayoutGrid, "Grid"]].map(([value, Icon, label]) => (
                <button key={label} type="button" onClick={() => setGrid(value)} aria-pressed={grid === value} aria-label={`${label} view`} className={`btn px-2 ${grid === value ? "btn-primary" : "btn-secondary"}`}>
                  <Icon size={15} />
                </button>
              ))}
            </div>
          </div>
          {shown.length === 0 && <p className="panel p-6 text-center text-sm text-muted">No snippet matches.</p>}
          {shown.length > 0 && (
            <ul className={grid ? "grid gap-3 sm:grid-cols-2 xl:grid-cols-3" : "panel divide-y divide-line"}>
              {shown.map((item) => {
                const { Icon, color } = fileIcon(`.${extensions[item.language]}`);
                return (
                  <li key={item.id} className={grid ? "panel flex flex-col gap-3 p-4" : "flex flex-wrap items-center gap-3 p-4"}>
                    <div className="flex min-w-0 flex-1 basis-48 items-start gap-2.5">
                      <Icon size={16} className={`mt-0.5 shrink-0 ${color}`} aria-hidden="true" />
                      <div className="min-w-0">
                        <p className="break-words text-sm font-semibold text-fg">{item.title}</p>
                        <p className="mt-0.5 text-xs text-muted">
                          {languageNames[item.language] || item.language} · {new Date(item.updatedAt).toLocaleDateString()}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      <button type="button" onClick={() => withSnippet(item.id, (snippet) => navigate("/editor", { state: { snippet } }))} className="btn btn-secondary">
                        <SquareTerminal size={15} />
                        Open
                      </button>
                      {[
                        ["Preview", Eye, () => withSnippet(item.id, setPreview)],
                        ["Review", Code2, () => withSnippet(item.id, ({ code, language }) => navigate("/reviewer", { state: { code, language } }))],
                        ["Copy", Copy, () => copy(item.id)],
                        ["Rename", Pencil, () => ask("rename", item)],
                        ["Delete", Trash2, () => ask("delete", item)],
                      ].map(([label, ActionIcon, action]) => (
                        <button key={label} type="button" onClick={action} aria-label={`${label} ${item.title}`} title={label} className="btn btn-secondary px-2">
                          <ActionIcon size={15} />
                        </button>
                      ))}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}

      {preview && (
        <Dialog title={preview.title} onClose={() => setPreview(null)}>
          <pre tabIndex={0} className="mt-3 max-h-[60dvh] overflow-auto rounded-lg bg-canvas p-3 font-mono text-xs text-fg">{preview.code}</pre>
          <div className="mt-4 flex justify-end">
            <button type="button" onClick={() => setPreview(null)} className="btn btn-secondary">Close</button>
          </div>
        </Dialog>
      )}

      {pending && (
        <Dialog title={pending.type === "delete" ? `Delete ${pending.item.title}?` : "Rename snippet"} onClose={() => setPending(null)}>
          <form onSubmit={confirm} className="mt-3">
            {pending.type === "delete" ? (
              <p className="text-sm text-muted">The snippet is removed for good.</p>
            ) : (
              <input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={80} required autoFocus aria-label="Snippet name" className="field" />
            )}
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setPending(null)} className="btn btn-secondary">Cancel</button>
              <button type="submit" disabled={saving || (pending.type === "rename" && !title.trim())} className={`btn ${pending.type === "delete" ? "btn-danger" : "btn-primary"}`}>
                {pending.type === "delete" ? "Delete snippet" : "Save name"}
              </button>
            </div>
          </form>
        </Dialog>
      )}
    </MainLayout>
  );
}

export default Snippets;
