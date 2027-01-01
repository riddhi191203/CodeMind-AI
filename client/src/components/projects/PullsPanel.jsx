import { useEffect, useState } from "react";
import { ExternalLink, GitPullRequest, Search, Sparkles } from "lucide-react";
import toast from "react-hot-toast";

import { getPull, listPulls, publishReview, reviewPull } from "../../services/github.api";

const message = (error, fallback) => error.response?.data?.message || fallback;
const TONE = { critical: "text-danger", major: "text-warning", minor: "text-info", nit: "text-muted" };

// The draft, where the user decides what gets posted.
function Draft({ projectId, number, review, canPublish, onPosted }) {
  const [chosen, setChosen] = useState(() => review.comments.map((item) => item.id));
  const [summary, setSummary] = useState(review.summary || "");
  const [confirming, setConfirming] = useState(false);
  const [posting, setPosting] = useState(false);
  const posted = review.status === "published";
  const counts = Object.keys(TONE).map((level) => [level, review.comments.filter((item) => item.severity === level).length]).filter(([, count]) => count);
  // Findings are read file by file.
  const ordered = [...review.comments].sort((a, b) => a.path.localeCompare(b.path) || a.line - b.line);

  const toggle = (id) => {
    setConfirming(false);
    setChosen((ids) => (ids.includes(id) ? ids.filter((item) => item !== id) : [...ids, id]));
  };

  const post = async () => {
    // Posting is public to the repository, so it takes a second click.
    if (!confirming) return setConfirming(true);
    try {
      setPosting(true);
      const { data } = await publishReview(projectId, number, { commentIds: chosen, summary });
      toast.success("Review posted to GitHub");
      onPosted(data.url);
    } catch (error) {
      toast.error(message(error, "Could not post the review"));
    } finally {
      setPosting(false);
      setConfirming(false);
    }
  };

  return (
    <section aria-label="Draft review" className="mt-4">
      <h3 className="text-sm font-semibold text-fg">{posted ? "Posted review" : "Draft review (not posted)"}</h3>
      <textarea value={summary} onChange={(event) => setSummary(event.target.value)} readOnly={posted} maxLength={3000} rows={3} aria-label="Summary" className="field mt-2 w-full" />

      {review.comments.length === 0 && <p className="mt-3 text-sm text-muted">No problems were found in the files reviewed.</p>}
      {counts.length > 0 && (
        <p className="mt-3 flex flex-wrap gap-x-3 text-xs">
          {counts.map(([level, count]) => <span key={level} className={TONE[level]}>{count} {level}</span>)}
        </p>
      )}
      <ul className="mt-3 space-y-3">
        {ordered.map((item) => (
          <li key={item.id} className="panel p-4">
            <label className="flex items-start gap-3">
              {!posted && <input type="checkbox" checked={chosen.includes(item.id)} onChange={() => toggle(item.id)} className="mt-1" />}
              <span className="min-w-0">
                <span className={`text-xs font-semibold uppercase ${TONE[item.severity]}`}>{item.severity}</span>
                <span className="ml-2 text-sm font-semibold text-fg">{item.title}</span>
                <span className="mt-1 block break-all font-mono text-xs text-subtle">{item.path}:{item.line}</span>
              </span>
            </label>
            <pre className="mt-2 overflow-auto rounded-lg bg-canvas px-3 py-2 font-mono text-xs text-fg">{item.context}</pre>
            <p className="mt-2 whitespace-pre-wrap break-words text-sm text-fg">{item.body}</p>
          </li>
        ))}
      </ul>

      {review.unplaced.length > 0 && (
        <details className="mt-3 text-sm text-muted">
          <summary className="cursor-pointer">{review.unplaced.length} notes could not be tied to a changed line, so they won't be posted</summary>
          <ul className="mt-2 space-y-2">
            {review.unplaced.map((item, index) => (
              <li key={index}><span className="font-mono text-xs">{item.path}</span>: {item.title}. {item.body}</li>
            ))}
          </ul>
        </details>
      )}
      {review.skipped.length > 0 && (
        <details className="mt-3 text-sm text-warning">
          <summary className="cursor-pointer">{review.skipped.length} changed files were not reviewed</summary>
          <ul className="mt-2 space-y-1 text-muted">
            {review.skipped.map((item) => (
              <li key={item.path} className="break-all"><span className="font-mono text-xs">{item.path}</span> ({item.reason})</li>
            ))}
          </ul>
        </details>
      )}

      {posted ? (
        <a href={review.url} target="_blank" rel="noreferrer" className="btn btn-secondary mt-4">
          <ExternalLink size={15} />
          View on GitHub
        </a>
      ) : canPublish ? (
        <button type="button" onClick={post} disabled={posting} className="btn btn-primary mt-4">
          {posting ? "Posting..." : confirming ? `Confirm: post ${chosen.length} comments` : "Post to GitHub"}
        </button>
      ) : (
        <p className="mt-4 text-sm text-muted">Posting needs write access to this repository.</p>
      )}
    </section>
  );
}

function PullDetail({ projectId, number }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [picked, setPicked] = useState([]);
  const [reviewing, setReviewing] = useState(false);

  useEffect(() => {
    getPull(projectId, number)
      .then(({ data: reply }) => setData(reply))
      .catch((err) => setError(message(err, "Could not load the pull request")));
  }, [projectId, number]);

  const run = async () => {
    try {
      setReviewing(true);
      const { data: reply } = await reviewPull(projectId, number, picked.length ? { paths: picked } : {});
      setData((old) => ({ ...old, pull: { ...old.pull, headSha: reply.review.headSha }, review: reply.review }));
    } catch (err) {
      toast.error(message(err, "The review failed"));
    } finally {
      setReviewing(false);
    }
  };

  if (error) return <p role="alert" className="panel p-6 text-sm text-danger">{error}</p>;
  if (!data) return <p role="status" className="panel p-6 text-sm text-muted">Loading the changes...</p>;

  const { pull, files, review } = data;
  const stale = review && review.headSha !== pull.headSha;

  return (
    <div className="panel p-4">
      <h2 className="break-words font-semibold text-fg">#{pull.number} {pull.title}</h2>
      <p className="mt-1 flex flex-wrap gap-x-3 font-mono text-xs">
        <span className="text-success">+{files.reduce((sum, file) => sum + (file.additions || 0), 0)}</span>
        <span className="text-danger">-{files.reduce((sum, file) => sum + (file.deletions || 0), 0)}</span>
        {pull.author && <span className="text-muted">by {pull.author}</span>}
      </p>
      <p className="mt-2 text-sm text-muted">
        {files.length} changed files. Tick files to review only those; otherwise as many as fit are reviewed. Their changes are sent to our AI provider, Groq.
      </p>
      <ul className="mt-3 max-h-56 space-y-1 overflow-auto">
        {files.map((file) => (
          <li key={file.path}>
            <label className={`flex items-start gap-2 text-xs ${file.reason ? "text-subtle" : "text-fg"}`}>
              <input
                type="checkbox"
                disabled={Boolean(file.reason)}
                checked={picked.includes(file.path)}
                onChange={() => setPicked((paths) => (paths.includes(file.path) ? paths.filter((item) => item !== file.path) : [...paths, file.path]))}
              />
              <span className="min-w-0 flex-1 break-all font-mono">{file.path}</span>
              {file.status && <span className="shrink-0 text-subtle">{file.status}</span>}
              {file.reason ? <span className="shrink-0">{file.reason}</span> : <span className="shrink-0 font-mono"><span className="text-success">+{file.additions}</span> <span className="text-danger">-{file.deletions}</span></span>}
            </label>
          </li>
        ))}
      </ul>
      <button type="button" onClick={run} disabled={reviewing} className="btn btn-primary mt-3">
        <Sparkles size={15} />
        {reviewing ? "Reviewing..." : review ? "Review again" : "Review changes"}
      </button>

      {stale && <p role="status" className="mt-3 text-sm text-warning">The pull request has changed since this review. Review it again before posting.</p>}
      {review && (
        <Draft
          key={review.createdAt}
          projectId={projectId}
          number={number}
          review={review}
          canPublish={data.canPublish && !stale}
          onPosted={(url) => setData((old) => ({ ...old, review: { ...old.review, status: "published", url } }))}
        />
      )}
    </div>
  );
}

export default function PullsPanel({ projectId }) {
  const [pulls, setPulls] = useState(null);
  const [error, setError] = useState("");
  const [number, setNumber] = useState(0);
  const [query, setQuery] = useState("");

  useEffect(() => {
    listPulls(projectId)
      .then(({ data }) => setPulls(data.pulls))
      .catch((err) => setError(message(err, "Could not list the pull requests")));
  }, [projectId]);

  if (error) return <p role="alert" className="panel p-6 text-sm text-danger">{error}</p>;
  if (!pulls) return <p role="status" className="panel p-6 text-sm text-muted">Loading pull requests...</p>;
  if (!pulls.length) return <p className="panel p-6 text-sm text-muted">This repository has no open pull requests.</p>;

  const wanted = query.trim().toLowerCase();
  const shown = pulls.filter((pull) => `#${pull.number} ${pull.title} ${pull.author}`.toLowerCase().includes(wanted));

  return (
    <div className="grid items-start gap-3 lg:grid-cols-[300px_minmax(0,1fr)]">
      <div className="panel overflow-hidden">
      <div className="relative border-b border-line p-2">
        <Search size={14} className="absolute left-5 top-1/2 -translate-y-1/2 text-subtle" />
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search pull requests" aria-label="Search pull requests" className="field pl-9" />
      </div>
      {shown.length === 0 && <p className="p-3 text-sm text-muted">No pull request matches.</p>}
      <ul aria-label="Open pull requests" className="max-h-[65dvh] divide-y divide-line overflow-auto">
        {shown.map((pull) => (
          <li key={pull.number}>
            <button type="button" aria-pressed={number === pull.number} onClick={() => setNumber(pull.number)} className={`w-full cursor-pointer p-3 text-left ${number === pull.number ? "bg-accent-strong/15" : ""}`}>
              <span className="block break-words text-sm text-fg">#{pull.number} {pull.title}</span>
              <span className="mt-1 flex items-center gap-1.5 text-xs text-subtle">
                <GitPullRequest size={12} aria-hidden="true" className={pull.draft ? "text-subtle" : "text-success"} />
                {pull.draft ? "Draft" : "Open"} · {pull.author}
                {pull.updatedAt && ` · ${new Date(pull.updatedAt).toLocaleDateString()}`}
              </span>
            </button>
          </li>
        ))}
      </ul>
      </div>
      {number ? (
        <PullDetail key={number} projectId={projectId} number={number} />
      ) : (
        <p className="panel p-6 text-sm text-muted">Choose a pull request to review it.</p>
      )}
    </div>
  );
}
