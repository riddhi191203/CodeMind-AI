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
    <div className="w-full">
      <div className="flex justify-end">
        <button type="button" onClick={copyReview} className="btn btn-secondary">
          {copied ? <Check size={14} /> : <Copy size={14} />}
          {copied ? "Copied" : "Copy all"}
        </button>
      </div>
      <div className="mt-3 text-slate-300">
        <Markdown>{review}</Markdown>
      </div>
    </div>
  );
}

export default ReviewOutput;
