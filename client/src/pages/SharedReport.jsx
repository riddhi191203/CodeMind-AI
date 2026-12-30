import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";

import api from "../api/api";
import Brand from "../components/ui/Brand";
import ReportView from "../components/ReportView";
import { modeLabels } from "../utils/report";

function SharedReport() {
  const { shareId } = useParams();
  const [review, setReview] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .get(`/api/review/shared/${shareId}`)
      .then(({ data }) => setReview(data.review))
      .catch((err) => setError(err.response?.data?.message || "Failed to load report"));
  }, [shareId]);

  return (
    <div className="min-h-screen bg-[#050716] px-4 py-6 text-slate-100">
      <div className="mx-auto max-w-5xl">
        <header className="flex items-center justify-between gap-4">
          <Link to="/"><Brand /></Link>
          <Link to="/register" className="brand-gradient rounded-xl px-4 py-2.5 text-sm font-bold text-white">
            Review your code
          </Link>
        </header>

        {error && <p className="mt-10 text-slate-400">{error}</p>}
        {!error && !review && <div className="mt-10 h-64 animate-pulse rounded-3xl bg-white/[0.06]" />}

        {review && (
          <main className="mt-8">
            <h1 className="text-3xl font-black text-white">Shared {modeLabels[review.mode]?.toLowerCase() || "report"}</h1>
            <p className="mb-6 mt-1 text-slate-500">
              {review.language} · {new Date(review.createdAt).toLocaleDateString()}
            </p>
            <ReportView review={review} />
          </main>
        )}
      </div>
    </div>
  );
}

export default SharedReport;
