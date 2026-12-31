import { useEffect, useRef, useState } from "react";
import { Download, GitCompare, Search, Trash2 } from "lucide-react";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";

import api from "../api/api";
import PageHeader from "../components/ui/PageHeader";
import MainLayout from "../layouts/MainLayout";
import Logo from "../components/ui/Logo";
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

  const deleteReport = async (id) => {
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
      <PageHeader title="Saved Reports" subtitle="Open, compare, share, download and delete past runs." />

      <div className="flex flex-wrap gap-2">
        <div className="relative min-w-0 flex-1 basis-60">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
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
        <div className="mt-6 rounded-3xl border border-indigo-400/30 bg-indigo-400/10 p-5 text-slate-200">
          <p className="font-bold text-white">Comparison ready</p>
          <p className="mt-2 text-sm">
            Score: {comparison.base.qualityScore ?? "–"} → {comparison.target.qualityScore ?? "–"} (change {comparison.scoreDelta}). Code changed:{" "}
            {comparison.codeChanged ? "Yes" : "No"}.
          </p>
        </div>
      )}

      {loading ? (
        <div className="mt-8 grid gap-5 lg:grid-cols-2">
          {[1, 2, 3, 4].map((item) => (
            <div key={item} className="h-56 animate-pulse rounded-3xl bg-white/[0.06]" />
          ))}
        </div>
      ) : reviews.length === 0 ? (
        <div className="mt-8 panel p-12 text-center">
          <Logo size={40} mono className="mx-auto text-slate-600" />
          <h2 className="mt-5 text-2xl font-black text-white">No reports found</h2>
          <p className="mt-2 text-slate-500">{query || modeFilter ? "Try a different search or filter." : "Run a review to build your report history."}</p>
        </div>
      ) : (
        <div className="mt-8 grid gap-5 lg:grid-cols-2">
          {reviews.map((review, index) => {
            const isSelected = selected.includes(review._id);

            return (
              <motion.article
                key={review._id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: (index % PAGE_SIZE) * 0.03 }}
                className={`overflow-hidden rounded-2xl border bg-[#0e1126] ${
                  isSelected ? "border-indigo-400" : "border-white/10"
                }`}
              >
                <div className="flex items-center justify-between border-b border-white/10 p-5">
                  <button
                    type="button"
                    onClick={() => toggleSelected(review._id)}
                    className="text-left"
                  >
                    <h2 className="text-sm font-semibold capitalize text-white">
                      {review.language || "Unknown"} {review.mode || "review"}
                    </h2>
                    <p className="mt-1 text-sm text-slate-500">
                      {new Date(review.createdAt).toLocaleDateString()}
                    </p>
                  </button>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => downloadReport(review._id)}
                      className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 text-slate-300 hover:bg-white/[0.06]"
                      aria-label="Download report"
                    >
                      <Download size={17} />
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleSelected(review._id)}
                      className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 text-slate-300 hover:bg-white/[0.06]"
                      aria-label="Select for compare"
                    >
                      <GitCompare size={17} />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        // Deleting is permanent, so it takes a second click.
                        if (pendingDelete === review._id) return deleteReport(review._id);
                        setPendingDelete(review._id);
                      }}
                      onBlur={() => setPendingDelete(null)}
                      className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 text-rose-300 hover:bg-rose-500/10"
                      aria-label="Delete report"
                    >
                      {pendingDelete === review._id ? <span className="text-xs font-bold">Sure?</span> : <Trash2 size={17} />}
                    </button>
                  </div>
                </div>

                <div className="p-5">
                  <p className="line-clamp-2 text-sm leading-6 text-slate-400">
                    {review.problemStatement || "CodeMind analysis report"}
                  </p>
                  <Link to={`/report/${review._id}`} className="mt-3 inline-block text-sm font-bold text-violet-300 hover:text-white">
                    Open report
                    {typeof review.report?.qualityScore === "number" && ` · score ${review.report.qualityScore}`}
                  </Link>
                  <pre className="mt-4 max-h-40 overflow-auto rounded-2xl border border-white/10 bg-[#0b0e20] p-4 text-xs leading-6 text-slate-300">
                    {review.code}
                  </pre>
                </div>
              </motion.article>
            );
          })}
        </div>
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
