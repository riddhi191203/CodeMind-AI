import Markdown from "./Markdown";

import {
  Copy,
  Check,
} from "lucide-react";

import { useState } from "react";

function ReviewOutput({ review }) {
  const [copied, setCopied] =
    useState(false);

  // Copy Full Review
  const copyReview = async () => {
    try {
      await navigator.clipboard.writeText(
        review
      );

      setCopied(true);

      setTimeout(() => {
        setCopied(false);
      }, 2000);
    } catch (error) {
      console.log(error);
    }
  };

 return (
  <div className="relative w-full">

    {/* Copy Button */}
    <button
      type="button"
      onClick={copyReview}
      className="absolute right-0 top-0 z-10 flex items-center gap-2 rounded-xl border border-white/10 bg-[#0f172a] px-3 py-2 text-xs font-medium text-slate-200 transition hover:bg-[#162033]"
    >
      {copied ? (
        <>
          <Check size={16} />
          Copied
        </>
      ) : (
        <>
          <Copy size={16} />
          Copy
        </>
      )}
    </button>

    <div className="pt-14 text-slate-300">
      <Markdown>{review}</Markdown>
    </div>

  </div>
);
}

export default ReviewOutput;