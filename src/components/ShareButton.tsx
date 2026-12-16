"use client";
import { useState } from "react";
import { Share2 } from "lucide-react";

/** Shares a short text through the phone's share sheet, or copies it on a computer. */
export function ShareButton({ text, className = "btn-gold h-12 px-6" }: { text: string; className?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className={className}
      onClick={async () => {
        try {
          if (navigator.share) await navigator.share({ text });
          else {
            await navigator.clipboard.writeText(text);
            setCopied(true);
          }
        } catch {}
      }}
    >
      <Share2 className="size-5" aria-hidden="true" /> {copied ? "Көшірілді" : "Бөлісу"}
    </button>
  );
}
