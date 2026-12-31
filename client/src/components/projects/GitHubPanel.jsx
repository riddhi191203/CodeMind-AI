import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { GitBranch, Lock } from "lucide-react";
import toast from "react-hot-toast";

import { disconnectGithub, getGithubStatus, importRepository, listRepositories } from "../../services/github.api";
import { goToGithub } from "./goToGithub";

const message = (error, fallback) => error.response?.data?.message || fallback;

function Repositories({ installationId, disabled }) {
  const navigate = useNavigate();
  const [list, setList] = useState({ repositories: null, page: 1, hasMore: false });
  const [importing, setImporting] = useState("");

  const load = (page) =>
    listRepositories(installationId, page)
      .then(({ data }) =>
        setList((old) => ({
          repositories: page === 1 ? data.repositories : [...old.repositories, ...data.repositories],
          page,
          hasMore: data.hasMore,
        }))
      )
      .catch((error) => {
        setList((old) => ({ ...old, repositories: old.repositories || [] }));
        toast.error(message(error, "Could not list the repositories"));
      });

  useEffect(() => {
    load(1);
    // The component is remounted for another account.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const bring = async (fullName) => {
    try {
      setImporting(fullName);
      const { data } = await importRepository({ installationId, fullName });
      navigate(`/projects/${data.project.id}`);
    } catch (error) {
      toast.error(message(error, "Import failed"));
      setImporting("");
    }
  };

  if (!list.repositories) return <p role="status" className="py-4 text-sm text-slate-400">Loading repositories...</p>;

  return (
    <>
      {list.repositories.length === 0 && <p className="py-4 text-sm text-slate-400">No repositories to show. Choose which ones the app may read.</p>}
      <ul className="max-h-72 divide-y divide-white/10 overflow-auto">
        {list.repositories.map((repo) => (
          <li key={repo.id} className="flex items-center gap-3 py-2">
            <span className="min-w-0 flex-1 break-all text-sm text-slate-200">
              {repo.fullName}
              {repo.private && <Lock size={12} aria-label="private" className="ml-2 inline text-slate-500" />}
            </span>
            <button type="button" onClick={() => bring(repo.fullName)} disabled={disabled || Boolean(importing)} className="btn btn-secondary">
              {importing === repo.fullName ? "Importing..." : "Import"}
            </button>
          </li>
        ))}
      </ul>
      {list.hasMore && <button type="button" onClick={() => load(list.page + 1)} className="btn btn-secondary mt-2">Load more</button>}
    </>
  );
}

export default function GitHubPanel({ full }) {
  const [status, setStatus] = useState(null);
  const [chosen, setChosen] = useState(0);

  useEffect(() => {
    getGithubStatus().then(({ data }) => setStatus(data)).catch(() => {});
  }, []);

  // Nothing is shown until the server has the GitHub app set up.
  if (!status?.available) return null;

  const { connection } = status;
  const installations = connection?.installations || [];
  const current = installations.find((item) => item.installationId === chosen) || installations[0];

  const disconnect = async () => {
    try {
      await disconnectGithub();
      setStatus({ available: true, connection: null });
      toast.success("GitHub disconnected");
    } catch (error) {
      toast.error(message(error, "Could not disconnect"));
    }
  };

  return (
    <section aria-label="Import from GitHub" className="panel mt-6 p-5">
      <div className="flex flex-wrap items-center gap-2">
        <GitBranch size={18} className="text-violet-300" />
        <h2 className="mr-auto font-semibold text-white">{connection ? `GitHub: ${connection.login}` : "Import from GitHub"}</h2>
        {connection ? (
          <>
            <button type="button" onClick={() => goToGithub("installUrl")} className="btn btn-secondary">Choose repositories</button>
            <button type="button" onClick={() => goToGithub("authorizeUrl")} className="btn btn-secondary">Refresh access</button>
            <button type="button" onClick={disconnect} className="btn btn-secondary">Disconnect</button>
          </>
        ) : (
          <button type="button" onClick={() => goToGithub("authorizeUrl")} className="btn btn-primary">Connect GitHub</button>
        )}
      </div>

      {!connection ? (
        <p className="mt-2 text-sm text-slate-400">Import a repository and keep it up to date. CodeMind can only read the repositories you choose.</p>
      ) : installations.length === 0 ? (
        <p className="mt-3 text-sm text-slate-400">The CodeMind app isn't installed on any account yet. Press Choose repositories.</p>
      ) : (
        <div className="mt-3">
          {installations.length > 1 && (
            <select value={current.installationId} onChange={(event) => setChosen(Number(event.target.value))} aria-label="GitHub account" className="field mb-1 w-auto">
              {installations.map((item) => <option key={item.installationId} value={item.installationId}>{item.accountLogin}</option>)}
            </select>
          )}
          <Repositories key={current.installationId} installationId={current.installationId} disabled={full} />
        </div>
      )}
    </section>
  );
}
