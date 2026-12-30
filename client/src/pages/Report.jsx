import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Link2, Link2Off } from "lucide-react";
import toast from "react-hot-toast";

import api from "../api/api";
import MainLayout from "../layouts/MainLayout";
import ReportView from "../components/ReportView";
import { modeLabels } from "../utils/report";

const shareUrl = (shareId) => `${window.location.origin}/share/${shareId}`;

function Report() {
  const { id } = useParams();
  const [review, setReview] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .get(`/api/review/${id}`)
      .then(({ data }) => setReview(data.review))
      .catch((err) => setError(err.response?.data?.message || "Failed to load report"));
  }, [id]);

  const share = async () => {
    try {
      const { data } = await api.post(`/api/review/${id}/share`);
      setReview((current) => ({ ...current, shareId: data.shareId }));
      await navigator.clipboard.writeText(shareUrl(data.shareId));
      toast.success("Public link copied");
    } catch {
      toast.error("Could not copy the link. Use the address shown below.");
    }
  };

  const unshare = async () => {
    try {
      await api.delete(`/api/review/${id}/share`);
      setReview((current) => ({ ...current, shareId: undefined }));
      toast.success("Public link turned off");
    } catch {
      toast.error("Could not turn off the link");
    }
  };

  const buttonClass =
    "inline-flex items-center gap-2 rounded-xl border border-white/10 px-4 py-2 text-sm font-semibold text-slate-200 hover:bg-white/10";

  return (
    <MainLayout>
      <Link to="/history" className="inline-flex items-center gap-2 text-sm font-semibold text-slate-400 hover:text-white">
        <ArrowLeft size={16} />
        Saved reports
      </Link>

      {error && <p className="mt-8 text-slate-400">{error}</p>}
      {!error && !review && <div className="mt-8 h-64 animate-pulse rounded-3xl bg-white/[0.06]" />}

      {review && (
        <>
          <div className="my-6 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="text-3xl font-black text-white">{modeLabels[review.mode] || review.mode}</h1>
              <p className="mt-1 text-slate-500">
                {review.language} · {new Date(review.createdAt).toLocaleString()}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={share} className={buttonClass}>
                <Link2 size={16} />
                {review.shareId ? "Copy public link" : "Share report"}
              </button>
              {review.shareId && (
                <button type="button" onClick={unshare} className={buttonClass}>
                  <Link2Off size={16} />
                  Stop sharing
                </button>
              )}
            </div>
          </div>

          {review.shareId && (
            <p className="mb-5 break-all text-sm text-slate-400">
              Anyone with this link can view the report:{" "}
              <a data-testid="share-link" href={shareUrl(review.shareId)} className="text-violet-300 underline">
                {shareUrl(review.shareId)}
              </a>
            </p>
          )}

          <ReportView review={review} />
        </>
      )}
    </MainLayout>
  );
}

export default Report;
