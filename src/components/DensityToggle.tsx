"use client";
import { useRouter } from "next/navigation";
import { Rows3, Rows2 } from "lucide-react";

/** Compact or roomy view for the teacher; kept in a cookie so the server draws the right one at once. */
export function DensityToggle({ compact }: { compact: boolean }) {
  const router = useRouter();
  const label = compact ? "Кең көрініс" : "Ықшам көрініс";
  return (
    <button type="button" title={label} aria-label={label} aria-pressed={compact}
      onClick={() => {
        document.cookie = `density=${compact ? "roomy" : "compact"}; path=/; max-age=31536000; samesite=lax`;
        router.refresh();
      }}
      className="grid min-h-11 min-w-11 place-items-center rounded-full text-muted hover:bg-soft hover:text-ink">
      {compact ? <Rows2 className="size-5" aria-hidden="true" /> : <Rows3 className="size-5" aria-hidden="true" />}
      <span>{label}</span>
    </button>
  );
}
