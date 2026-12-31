import { useState } from "react";
import { Search } from "lucide-react";
import toast from "react-hot-toast";

import { searchProject } from "../../services/projects.api";

// Searches what is inside the files, unlike the file list's name filter.
function SearchPanel({ projectId, onOpen }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState(null);
  const [searching, setSearching] = useState(false);

  const search = async (event) => {
    event.preventDefault();
    if (!query.trim()) return;
    try {
      setSearching(true);
      const { data } = await searchProject(projectId, query);
      setResults(data.results);
    } catch (error) {
      toast.error(error.response?.data?.message || "Search failed");
    } finally {
      setSearching(false);
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <form onSubmit={search} className="flex gap-2 border-b border-white/10 p-2">
        <input value={query} onChange={(event) => setQuery(event.target.value)} maxLength={200} placeholder="Search the code" aria-label="Search the code" className="field min-w-0 flex-1" />
        <button type="submit" disabled={searching} aria-label="Search" className="btn btn-secondary px-3"><Search size={15} /></button>
      </form>
      <ul className="min-h-0 flex-1 overflow-auto p-2">
        {results?.length === 0 && <li className="p-2 text-sm text-slate-500">Nothing found.</li>}
        {results?.map((result) => (
          <li key={`${result.path}:${result.startLine}`}>
            <button type="button" onClick={() => onOpen(result.path, result)} className="w-full cursor-pointer rounded-lg p-2 text-left hover:bg-white/5">
              <p className="truncate text-sm font-medium text-slate-200">{result.symbol || result.path.split("/").at(-1)}</p>
              <p className="truncate font-mono text-xs text-slate-500">{result.path}:{result.startLine}</p>
              <pre className="mt-1 overflow-hidden text-xs text-slate-400">{result.snippet}</pre>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default SearchPanel;
