import { Check, ShieldAlert } from "lucide-react";

const lines = [
  [" ", "def get_user(db, name):"],
  ["-", '    query = "SELECT * FROM users WHERE name = \'" + name + "\'"'],
  ["-", "    return db.execute(query)"],
  ["+", '    query = "SELECT * FROM users WHERE name = ?"'],
  ["+", "    return db.execute(query, (name,))"],
];

const lineStyles = {
  " ": "text-slate-300",
  "-": "bg-rose-500/10 text-rose-200",
  "+": "bg-emerald-500/10 text-emerald-200",
};

// A static, illustrative review used on the public pages.
function ReviewPreview() {
  return (
    <figure className="panel overflow-hidden text-left shadow-2xl shadow-black/50">
      <figcaption className="flex items-center justify-between border-b border-white/10 px-4 py-3 text-xs text-slate-400">
        <span className="font-mono">users.py</span>
        <span className="rounded-full border border-white/10 px-2.5 py-0.5">Sample review</span>
      </figcaption>

      <pre className="overflow-x-auto py-3 font-mono text-xs leading-6">
        {lines.map(([mark, code]) => (
          <div key={mark + code} className={`flex w-max min-w-full px-4 ${lineStyles[mark]}`}>
            <span aria-hidden="true" className="w-5 shrink-0 select-none text-slate-500">{mark}</span>
            <code>{code}</code>
          </div>
        ))}
      </pre>

      <div className="space-y-3 border-t border-white/10 p-4 text-sm">
        <p className="flex items-start gap-2.5 text-slate-300">
          <ShieldAlert size={16} className="mt-0.5 shrink-0 text-amber-300" />
          <span><strong className="font-semibold text-white">SQL injection.</strong> User input is concatenated into the query.</span>
        </p>
        <p className="flex items-start gap-2.5 text-slate-300">
          <Check size={16} className="mt-0.5 shrink-0 text-emerald-300" />
          <span><strong className="font-semibold text-white">Fixed.</strong> A parameterised query keeps input as data.</span>
        </p>
      </div>
    </figure>
  );
}

export default ReviewPreview;
