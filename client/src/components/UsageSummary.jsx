import { useEffect, useState } from "react";

import { getUsage } from "../services/auth.api";

const rows = [
  ["ai", "AI requests"],
  ["run", "Code runs"],
  ["projects", "Projects"],
];

function UsageSummary() {
  const [usage, setUsage] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    getUsage()
      .then(({ data }) => setUsage(data.usage))
      .catch(() => setFailed(true));
  }, []);

  if (failed) return <p className="text-sm text-muted">Could not load your usage.</p>;
  if (!usage) return <p className="text-sm text-muted">Loading...</p>;

  return (
    <>
      <dl className="space-y-3 text-sm">
      {/* A row is shown only when the server reports it. */}
      {rows.filter(([key]) => usage[key]).map(([key, label]) => (
        <div key={key} className="grid grid-cols-[1fr_auto] gap-x-3">
          <dt className="text-fg">{label}</dt>
          <dd className="font-semibold text-fg">{usage[key].used} of {usage[key].limit}</dd>
          {/* The bar repeats the figures above. */}
          <dd aria-hidden="true" className="col-span-2 mt-1.5 h-1.5 overflow-hidden rounded-full bg-line">
            <div className="h-full bg-accent-strong" style={{ width: `${Math.min(100, (usage[key].used / usage[key].limit) * 100 || 0)}%` }} />
          </dd>
        </div>
      ))}
      </dl>
      <p className="mt-3 text-xs text-subtle">Daily limits reset at midnight UTC.</p>
    </>
  );
}

export default UsageSummary;
