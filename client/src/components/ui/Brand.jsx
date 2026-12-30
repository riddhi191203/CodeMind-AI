import Logo from "./Logo";

function Brand({ compact = false }) {
  return (
    <div className="flex items-center gap-3">
      <Logo size={40} />

      {!compact && (
        <div className="min-w-0">
          <p className="truncate text-xl font-black tracking-tight text-white">
            CodeMind<span className="text-violet-300">.AI</span>
          </p>
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-slate-400">
            AI Engine
          </p>
        </div>
      )}
    </div>
  );
}

export default Brand;
