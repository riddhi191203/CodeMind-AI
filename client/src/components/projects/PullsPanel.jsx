import { useEffect, useState } from "react";
import { ExternalLink, Sparkles } from "lucide-react";
import toast from "react-hot-toast";

import { getPull, listPulls, publishReview, reviewPull } from "../../services/github.api";

const message = (error, fallback) => error.response?.data?.message || fallback;
const TONE = { critical: "text-rose-300", major: "text-amber-300", minor: "text-sky-300", nit: "text-slate-400" };

// The draft, where the user decides what gets posted.
function Draft({ projectId, number, review, canPublish, onPosted }) {
  const [chosen, setChosen] = useState(() => review.comments.map((item) => item.id));
  const [summary, setSummary] = useState(review.summary || "");
  const [confirming, setConfirming] = useState(false);
  const [posting, setPosting] = useState(false);
  const posted = review.status === "published";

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
      <h3 className="text-sm font-semibold text-white">{posted ? "Posted review" : "Draft review (not posted)"}</h3>
      <textarea value={summary} onChange={(event) => setSummary(event.target.value)} readOnly={posted} maxLength={3000} rows={3} aria-label="Summary" className="field mt-2 w-full" />

      {review.comments.length === 0 && <p className="mt-3 text-sm text-slate-400">No problems were found in the files reviewed.</p>}
      <ul className="mt-3 space-y-3">
        {review.comments.map((item) => (
          <li key={item.id} className="panel p-4">
            <label className="flex items-start gap-3">
              {!posted && <input type="checkbox" checked={chosen.includes(item.id)} onChange={() => toggle(item.id)} className="mt-1" />}
              <span className="min-w-0">
                <span className={`text-xs font-semibold uppercase ${TONE[item.severity]}`}>{item.severity}</span>
                <span className="ml-2 text-sm font-semibold text-white">{item.title}</span>
                <span className="mt-1 block break-all font-mono text-xs text-slate-500">{item.path}:{item.line}</span>
              </span>
            </label>
            <pre className="mt-2 overflow-auto rounded-lg bg-black/40 px-3 py-2 font-mono text-xs text-slate-300">{item.context}</pre>
            <p className="mt-2 whitespace-pre-wrap break-words text-sm text-slate-300">{item.body}</p>
          </li>
        ))}
      </ul>

      {review.unplaced.length > 0 && (
        <details className="mt-3 text-sm text-slate-400">
          <summary className="cursor-pointer">{review.unplaced.length} notes could not be tied to a changed line, so they won't be posted</summary>
          <ul className="mt-2 space-y-2">
            {review.unplaced.map((item, index) => (
              <li key={index}><span className="font-mono text-xs">{item.path}</span>: {item.title}. {item.body}</li>
            ))}
          </ul>
        </details>
      )}
      {review.skipped.length > 0 && (
        <details className="mt-3 text-sm text-amber-200">
          <summary className="cursor-pointer">{review.skipped.length} changed files were not reviewed</summary>
          <ul className="mt-2 space-y-1 text-slate-400">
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
        <p className="mt-4 text-sm text-slate-400">Posting needs write access to this repository.</p>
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

  if (error) return <p role="alert" className="panel p-6 text-sm text-rose-200">{error}</p>;
  if (!data) return <p role="status" className="panel p-6 text-sm text-slate-400">Loading the changes...</p>;

  const { pull, files, review } = data;
  const stale = review && review.headSha !== pull.headSha;

  return (
    <div className="panel p-4">
      <h2 className="break-words font-semibold text-white">#{pull.number} {pull.title}</h2>
      <p className="mt-1 text-sm text-slate-400">
        {files.length} changed files. Tick files to review only those; otherwise as many as fit are reviewed. Their changes are sent to our AI provider, Groq.
      </p>
      <ul className="mt-3 max-h-56 space-y-1 overflow-auto">
        {files.map((file) => (
          <li key={file.path}>
            <label className={`flex items-start gap-2 text-xs ${file.reason ? "text-slate-600" : "text-slate-300"}`}>
              <input
                type="checkbox"
                disabled={Boolean(file.reason)}
                checked={picked.includes(file.path)}
                onChange={() => setPicked((paths) => (paths.includes(file.path) ? paths.filter((item) => item !== file.path) : [...paths, file.path]))}
              />
              <span className="min-w-0 flex-1 break-all font-mono">{file.path}</span>
              <span className="shrink-0">{file.reason || `+${file.additions} -${file.deletions}`}</span>
            </label>
          </li>
        ))}
      </ul>
      <button type="button" onClick={run} disabled={reviewing} className="btn btn-primary mt-3">
        <Sparkles size={15} />
        {reviewing ? "Reviewing..." : review ? "Review again" : "Review changes"}
      </button>

      {stale && <p role="status" className="mt-3 text-sm text-amber-200">The pull request has changed since this review. Review it again before posting.</p>}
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

  useEffect(() => {
    listPulls(projectId)
      .then(({ data }) => setPulls(data.pulls))
      .catch((err) => setError(message(err, "Could not list the pull requests")));
  }, [projectId]);

  if (error) return <p role="alert" className="panel p-6 text-sm text-rose-200">{error}</p>;
  if (!pulls) return <p role="status" className="panel p-6 text-sm text-slate-400">Loading pull requests...</p>;
  if (!pulls.length) return <p className="panel p-6 text-sm text-slate-400">This repository has no open pull requests.</p>;

  return (
    <div className="grid items-start gap-3 lg:grid-cols-[280px_minmax(0,1fr)]">
      <ul aria-label="Open pull requests" className="panel divide-y divide-white/10">
        {pulls.map((pull) => (
          <li key={pull.number}>
            <button type="button" aria-pressed={number === pull.number} onClick={() => setNumber(pull.number)} className={`w-full cursor-pointer p-3 text-left ${number === pull.number ? "bg-violet-500/15" : ""}`}>
              <span className="block break-words text-sm text-white">#{pull.number} {pull.title}</span>
              <span className="text-xs text-slate-500">{pull.author}{pull.draft && " · draft"}</span>
            </button>
          </li>
        ))}
      </ul>
      {number ? (
        <PullDetail key={number} projectId={projectId} number={number} />
      ) : (
        <p className="panel p-6 text-sm text-slate-400">Choose a pull request to review it.</p>
      )}
    </div>
  );
}
