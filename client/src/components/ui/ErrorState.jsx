import { TriangleAlert } from "lucide-react";

// Something that could not be loaded.
function ErrorState({ children, className = "" }) {
  return (
    <p role="alert" className={`flex items-start gap-2 rounded-lg border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger ${className}`}>
      <TriangleAlert size={16} className="mt-0.5 shrink-0" />
      <span>{children}</span>
    </p>
  );
}

export default ErrorState;
