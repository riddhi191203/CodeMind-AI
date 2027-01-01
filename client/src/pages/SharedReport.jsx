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
    <div className="min-h-screen bg-canvas px-4 py-6 text-fg">
      <div className="mx-auto max-w-5xl">
        <header className="flex items-center justify-between gap-4">
          <Link to="/"><Brand /></Link>
          <Link to="/register" className="rounded-md bg-accent-fill px-4 py-2.5 text-sm font-bold text-fg">
            Review your code
          </Link>
        </header>

        {error && <p className="mt-10 text-muted">{error}</p>}
        {!error && !review && <div className="mt-10 h-64 animate-pulse rounded-xl bg-raised" />}

        {review && (
          <main className="mt-8">
            <h1 className="text-xl font-semibold text-fg">Shared {modeLabels[review.mode]?.toLowerCase() || "report"}</h1>
            <p className="mb-6 mt-1 text-subtle">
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
