import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Braces, Code2, Copy, Plus, SquareTerminal, Trash2 } from "lucide-react";
import toast from "react-hot-toast";

import PageHeader from "../components/ui/PageHeader";
import MainLayout from "../layouts/MainLayout";
import { deleteSnippet, getSnippet, listSnippets } from "../services/workspace.api";
import { languageNames } from "../utils/detectLanguage";

const message = (error, fallback) => error.response?.data?.message || fallback;

function Snippets() {
  const navigate = useNavigate();
  const [snippets, setSnippets] = useState(null);
  const [limit, setLimit] = useState(0);
  const [query, setQuery] = useState("");
  const [pendingDelete, setPendingDelete] = useState(null);

  useEffect(() => {
    listSnippets()
      .then(({ data }) => {
        setSnippets(data.snippets);
        setLimit(data.limit);
      })
      .catch((error) => {
        setSnippets([]);
        toast.error(message(error, "Failed to load snippets"));
      });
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

  const remove = async (id) => {
    try {
      await deleteSnippet(id);
      setSnippets((items) => items.filter((item) => item.id !== id));
      toast.success("Snippet deleted");
    } catch (error) {
      toast.error(message(error, "Delete failed"));
    }
  };

  const shown = snippets?.filter((item) => item.title.toLowerCase().includes(query.trim().toLowerCase()));

  return (
    <MainLayout>
      <PageHeader title="Snippets" subtitle={limit ? `Code you saved from the editor. ${snippets.length} of ${limit} used.` : "Code you saved from the editor."}>
        <Link to="/editor" className="btn btn-primary">
          <Plus size={16} />
          New snippet
        </Link>
      </PageHeader>

      {!snippets ? (
        <div className="h-40 animate-pulse rounded-2xl bg-white/[0.06]" />
      ) : snippets.length === 0 ? (
        <div className="panel p-12 text-center">
          <Braces size={36} className="mx-auto text-slate-600" />
          <h2 className="mt-4 text-lg font-semibold text-white">No snippets yet</h2>
          <p className="mt-1 text-sm text-slate-400">Write code in the editor and press Save snippet.</p>
        </div>
      ) : (
        <>
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search by title" aria-label="Search snippets" className="field mb-3 max-w-md" />
          {shown.length === 0 && <p className="text-sm text-slate-400">No snippet has that title.</p>}
          <ul className="panel divide-y divide-white/10">
            {shown.map((item) => (
              <li key={item.id} className="flex flex-wrap items-center gap-3 p-4">
                <div className="min-w-0 flex-1 basis-48">
                  <p className="break-words font-semibold text-white">{item.title}</p>
                  <p className="mt-0.5 text-sm text-slate-400">
                    {languageNames[item.language] || item.language} · {new Date(item.updatedAt).toLocaleDateString()}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => withSnippet(item.id, (snippet) => navigate("/editor", { state: { snippet } }))} className="btn btn-secondary">
                    <SquareTerminal size={15} />
                    Open
                  </button>
                  <button type="button" onClick={() => withSnippet(item.id, ({ code, language }) => navigate("/reviewer", { state: { code, language } }))} className="btn btn-secondary">
                    <Code2 size={15} />
                    Review
                  </button>
                  <button type="button" onClick={() => copy(item.id)} aria-label={`Copy ${item.title}`} className="btn btn-secondary">
                    <Copy size={15} />
                  </button>
                  <button
                    type="button"
                    // Deleting is permanent, so it takes a second click.
                    onClick={() => (pendingDelete === item.id ? remove(item.id) : setPendingDelete(item.id))}
                    onBlur={() => setPendingDelete(null)}
                    aria-label={`Delete ${item.title}`}
                    className="btn btn-danger"
                  >
                    {pendingDelete === item.id ? "Sure?" : <Trash2 size={15} />}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </MainLayout>
  );
}

export default Snippets;
