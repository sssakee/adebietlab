"use client";
import { useFormStatus } from "react-dom";
import { Mascot } from "./Mascot";

/** While a submitted work is on its way: the envelope closes and flies off, then Қырантай reads it until the AI has checked it. */
export function SendingNote() {
  const { pending } = useFormStatus();
  if (!pending) return null;
  return (
    <div role="status" className="flex items-center gap-4 rounded-2xl bg-accent-soft p-4">
      <span className="relative h-20 w-16 shrink-0" aria-hidden="true">
        <svg viewBox="0 0 64 48" className="envelope-fly absolute inset-x-0 top-3 w-16 text-primary motion-reduce:hidden">
          <rect x="3" y="6" width="58" height="38" rx="5" className="fill-surface" stroke="currentColor" strokeWidth="3" />
          <path d="M6 41l20-16M58 41L38 25" fill="none" stroke="currentColor" strokeWidth="2" />
          {/* the flap folds down over the letter (scale on y, no filters) */}
          <path className="envelope-flap" d="M5 8l27 22L59 8" fill="none" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" />
        </svg>
        <Mascot size={56} mood="think" alt="" className="envelope-reader absolute inset-0" />
      </span>
      <p className="font-bold">
        Жұмысың жіберілді. Қырантай оны оқып, ЖИ тексеріп жатыр…
        <span className="block text-sm font-medium text-muted">Бетті жаппа, бірнеше секунд кетеді.</span>
      </p>
    </div>
  );
}
