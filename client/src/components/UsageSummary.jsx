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

  if (failed) return <p className="text-sm text-slate-400">Could not load your usage.</p>;
  if (!usage) return <p className="text-sm text-slate-400">Loading...</p>;

  return (
    <dl className="space-y-3 text-sm">
      {/* A row is shown only when the server reports it. */}
      {rows.filter(([key]) => usage[key]).map(([key, label]) => (
        <div key={key}>
          <div className="flex justify-between gap-3">
            <dt className="text-slate-300">{label}</dt>
            <dd className="font-semibold text-white">{usage[key].used} of {usage[key].limit}</dd>
          </div>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/10">
            <div className="h-full bg-violet-500" style={{ width: `${Math.min(100, (usage[key].used / usage[key].limit) * 100 || 0)}%` }} />
          </div>
        </div>
      ))}
    </dl>
  );
}

export default UsageSummary;
