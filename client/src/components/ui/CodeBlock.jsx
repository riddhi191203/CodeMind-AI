import { useState } from "react";
import { Check, Copy } from "lucide-react";
import toast from "react-hot-toast";

// The frame around a block of code: its language, and a button that copies it.
function CodeBlock({ language, code, children }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy");
    }
  };

  return (
    <div className="my-3 overflow-hidden rounded-lg border border-line bg-canvas">
      <div className="flex items-center justify-between gap-3 border-b border-line bg-surface py-0.5 pl-3 pr-1">
        <span className="font-mono text-xs text-subtle">{language || "text"}</span>
        <button type="button" onClick={copy} aria-label="Copy code" className="flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-xs text-muted hover:bg-raised hover:text-fg">
          {copied ? <Check size={13} /> : <Copy size={13} />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      {children}
    </div>
  );
}

export default CodeBlock;
