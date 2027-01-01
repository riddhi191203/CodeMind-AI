import { useState } from "react";
import { Link } from "react-router-dom";
import { Save } from "lucide-react";
import toast from "react-hot-toast";

import { createSnippet, updateSnippet } from "../services/workspace.api";

// Saves what is in the editor. `opened` is the snippet it came from, if any.
function SnippetSaver({ opened, language, code }) {
  const [saved, setSaved] = useState(opened || null);
  const [title, setTitle] = useState(opened?.title || "");
  const [busy, setBusy] = useState(false);

  const save = async (asNew) => {
    if (!title.trim()) return toast.error("Give the snippet a title");
    try {
      setBusy(true);
      const snippet = { title, language, code };
      const { data } = await (saved && !asNew ? updateSnippet(saved.id, snippet) : createSnippet(snippet));
      setSaved(data.snippet);
      toast.success("Snippet saved");
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not save the snippet");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        save(false);
      }}
      className="flex flex-wrap items-center gap-2"
    >
      <input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={80} placeholder="Snippet title" aria-label="Snippet title" className="field min-w-0 flex-1 basis-40 sm:max-w-64" />
      <button type="submit" disabled={busy} className="btn btn-secondary">
        <Save size={15} />
        {saved ? "Save changes" : "Save snippet"}
      </button>
      {saved && (
        <button type="button" onClick={() => save(true)} disabled={busy} className="btn btn-secondary">
          Save as new
        </button>
      )}
      <Link to="/snippets" className="text-sm font-semibold text-accent hover:underline">All snippets</Link>
    </form>
  );
}

export default SnippetSaver;
