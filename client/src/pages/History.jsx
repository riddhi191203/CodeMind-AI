import { useEffect, useRef, useState } from "react";
import { Copy, Download, FileText, GitCompare, Search, Trash2 } from "lucide-react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";

import api from "../api/api";
import PageHeader from "../components/ui/PageHeader";
import MainLayout from "../layouts/MainLayout";
import Dialog from "../components/ui/Dialog";
import EmptyState from "../components/ui/EmptyState";
import Skeleton from "../components/ui/Skeleton";
import { languageNames } from "../utils/detectLanguage";
import { modeLabels } from "../utils/report";

const PAGE_SIZE = 20;

function History() {
  const [reviews, setReviews] = useState([]);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState([]);
  const [comparison, setComparison] = useState(null);
  const [loading, setLoading] = useState(true);
  const [modeFilter, setModeFilter] = useState("");
  const [pendingDelete, setPendingDelete] = useState(null);
  const [nextCursor, setNextCursor] = useState(null);
  const [loadingMore, setLoadingMore] = useState(false);
  // Numbers each search, so a slow reply to an older one is ignored.
  const latest = useRef(0);

  const fetchPage = (cursor) =>
    api.get("/api/review/history", {
      params: {
        search: query.trim() || undefined,
        mode: modeFilter || undefined,
        limit: PAGE_SIZE,
        cursor,
      },
    });

  useEffect(() => {
    const run = ++latest.current;
    // Wait for a pause in typing before searching.
    const timer = setTimeout(
      async () => {
        try {
          const { data } = await fetchPage();
          if (run !== latest.current) return;
          setReviews(data.reviews || []);
          setNextCursor(data.nextCursor);
        } catch (error) {
          if (run === latest.current) toast.error(error.response?.data?.message || "Failed to load reports");
        } finally {
          if (run === latest.current) setLoading(false);
        }
      },
      query ? 300 : 0
    );

    return () => clearTimeout(timer);
    // fetchPage only reads the two values listed here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, modeFilter]);

  const loadMore = async () => {
    const run = latest.current;
    try {
      setLoadingMore(true);
      const { data } = await fetchPage(nextCursor);
      if (run !== latest.current) return;
      setReviews((items) => [...items, ...data.reviews]);
      setNextCursor(data.nextCursor);
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to load more reports");
    } finally {
      setLoadingMore(false);
    }
  };

  const toggleSelected = (id) => {
    setSelected((items) =>
      items.includes(id) ? items.filter((item) => item !== id) : [...items, id].slice(-2)
    );
  };

  const downloadReport = async (id) => {
    try {
      const { data } = await api.get(`/api/review/${id}/download`, {
        responseType: "blob",
      });
      const url = URL.createObjectURL(data);
      const link = document.createElement("a");
      link.href = url;
      link.download = `codemind-report-${id}.md`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      toast.error(error.response?.data?.message || "Download failed");
    }
  };

  const copyCode = (code) =>
    navigator.clipboard
      .writeText(code)
      .then(() => toast.success("Code copied"))
      .catch(() => toast.error("Could not copy"));

  const deleteReport = async (id) => {
    setPendingDelete(null);
    try {
      await api.delete(`/api/review/${id}`);
      setReviews((items) => items.filter((item) => item._id !== id));
      setSelected((items) => items.filter((item) => item !== id));
      toast.success("Report deleted");
    } catch (error) {
      toast.error(error.response?.data?.message || "Delete failed");
    }
  };

  const compareReports = async () => {
    if (selected.length !== 2) {
      toast.error("Select exactly two reports to compare");
      return;
    }

    try {
      const { data } = await api.post("/api/review/compare", {
        baseId: selected[0],
        targetId: selected[1],
      });
      setComparison(data.comparison);
      toast.success("Reports compared");
    } catch (error) {
      toast.error(error.response?.data?.message || "Compare failed");
    }
  };

  return (
    <MainLayout>
      <PageHeader title="Saved Reports" subtitle="Newest first. Open a report to share it; select two to compare." />

      <div className="flex flex-wrap gap-2">
        <div className="relative min-w-0 flex-1 basis-60">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-subtle" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search code, report text or language"
            aria-label="Search history"
            className="field pl-9"
          />
        </div>
        <select value={modeFilter} onChange={(event) => setModeFilter(event.target.value)} aria-label="Filter by tool" className="field w-auto">
          <option value="">All tools</option>
          {Object.entries(modeLabels).filter(([value]) => value !== "fix").map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>
        <button type="button" onClick={compareReports} disabled={selected.length !== 2} className="btn btn-secondary">
          <GitCompare size={16} />
          Compare ({selected.length}/2)
        </button>
      </div>

      {comparison && (
        <div role="status" className="panel mt-4 p-4 text-sm">
          <p className="font-semibold text-fg">Comparison</p>
          <p className="mt-1 text-muted">
            Score: {comparison.base.qualityScore ?? "–"} → {comparison.target.qualityScore ?? "–"} (change {comparison.scoreDelta}). Code changed:{" "}
            {comparison.codeChanged ? "Yes" : "No"}.
          </p>
        </div>
      )}

      {loading ? (
        <Skeleton className="mt-4 h-64" />
      ) : reviews.length === 0 ? (
        <EmptyState icon={FileText} title="No reports found" className="mt-4">
          {query || modeFilter ? "Try a different search or filter." : "Run a review to build your report history."}
        </EmptyState>
      ) : (
        <ul className="panel mt-4 divide-y divide-line">
          {reviews.map((review) => {
            const isSelected = selected.includes(review._id);
            const title = `${modeLabels[review.mode] || review.mode || "Review"} · ${languageNames[review.language] || review.language || "Unknown"}`;

            return (
              <li key={review._id} className={`flex flex-wrap items-start gap-3 p-4 ${isSelected ? "bg-accent-strong/10" : ""}`}>
                <input type="checkbox" checked={isSelected} onChange={() => toggleSelected(review._id)} aria-label={`Select ${title} for compare`} className="mt-1" />
                <div className="min-w-0 flex-1 basis-60">
                  <h2 className="text-sm font-semibold text-fg">{title}</h2>
                  <p className="mt-0.5 text-xs text-subtle">
                    {new Date(review.createdAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}
                    {typeof review.report?.qualityScore === "number" && ` · score ${review.report.qualityScore}`}
                    {review.shareId && " · shared"}
                  </p>
                  {review.problemStatement && <p className="mt-1 line-clamp-1 text-sm text-muted">{review.problemStatement}</p>}
                  <pre className="mt-2 line-clamp-2 overflow-hidden whitespace-pre-wrap break-all font-mono text-xs text-subtle">{review.code}</pre>
                </div>
                <div className="flex gap-1">
                  <Link to={`/report/${review._id}`} className="btn btn-secondary">Open report</Link>
                  <button type="button" onClick={() => copyCode(review.code)} aria-label="Copy code" title="Copy code" className="btn btn-secondary px-2"><Copy size={15} /></button>
                  <button type="button" onClick={() => downloadReport(review._id)} aria-label="Download report" title="Download" className="btn btn-secondary px-2"><Download size={15} /></button>
                  <button type="button" onClick={() => setPendingDelete(review)} aria-label="Delete report" title="Delete" className="btn btn-secondary px-2"><Trash2 size={15} /></button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {pendingDelete && (
        <Dialog title="Delete this report?" onClose={() => setPendingDelete(null)}>
          <p className="mt-3 text-sm text-muted">It is removed for good, along with its public link if it has one.</p>
          <div className="mt-5 flex justify-end gap-2">
            <button type="button" onClick={() => setPendingDelete(null)} className="btn btn-secondary">Cancel</button>
            <button type="button" onClick={() => deleteReport(pendingDelete._id)} className="btn btn-danger">Delete report</button>
          </div>
        </Dialog>
      )}

      {!loading && nextCursor && (
        <div className="mt-6 flex justify-center">
          <button type="button" onClick={loadMore} disabled={loadingMore} className="btn btn-secondary">
            {loadingMore ? "Loading..." : "Load more"}
          </button>
        </div>
      )}
    </MainLayout>
  );
}

export default History;
