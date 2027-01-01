import { RotateCcw } from "lucide-react";

import ErrorState from "../ui/ErrorState";
import Skeleton from "../ui/Skeleton";

// Loading, failure and not-yet-run states of a result. Renders `children` otherwise.
function ResultState({ loading, error, onRetry, empty, hasResult, children }) {
  if (loading) {
    return (
      <div className="space-y-3">
        <p className="text-sm text-muted">The AI is working on your code...</p>
        <Skeleton className="h-24" />
        <Skeleton className="h-48" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {error && (
        <div className="space-y-2">
          <ErrorState>{error}</ErrorState>
          <button type="button" onClick={onRetry} className="btn btn-secondary">
            <RotateCcw size={15} />
            Try again
          </button>
        </div>
      )}
      {hasResult ? children : !error && <p className="text-sm leading-6 text-muted">{empty}</p>}
    </div>
  );
}

export default ResultState;
