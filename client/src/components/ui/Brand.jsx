import Logo from "./Logo";

function Brand({ compact = false }) {
  return (
    <span className="flex items-center gap-2">
      <Logo size={28} />
      {!compact && (
        <span className="text-base font-semibold tracking-tight text-fg">
          CodeMind<span className="text-accent">.AI</span>
        </span>
      )}
    </span>
  );
}

export default Brand;
