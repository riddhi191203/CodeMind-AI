const tones = {
  neutral: "border-line-strong bg-raised text-muted",
  success: "border-success/40 bg-success/10 text-success",
  warning: "border-warning/40 bg-warning/10 text-warning",
  danger: "border-danger/40 bg-danger/10 text-danger",
};

function StatusBadge({ tone = "neutral", children }) {
  return <span className={`inline-block rounded-md border px-1.5 py-0.5 text-xs font-medium ${tones[tone]}`}>{children}</span>;
}

export default StatusBadge;
