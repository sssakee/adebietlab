"use client";
import { useEffect, useState } from "react";
import { Star } from "lucide-react";

/**
 * «+N» flies up when the student's discoveries grow, on whichever page they land after earning them.
 * The last count seen lives in localStorage; the first visit only remembers it.
 */
export function PointsFly({ userId, points }: { userId: string; points: number }) {
  const [gain, setGain] = useState(0);
  useEffect(() => {
    const key = `al_pts_${userId}`;
    const seen = Number(localStorage.getItem(key) ?? -1);
    localStorage.setItem(key, String(points));
    if (seen < 0 || points <= seen) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- comparing with the browser's own storage
    setGain(points - seen);
    const t = setTimeout(() => setGain(0), 2200);
    return () => clearTimeout(t);
  }, [userId, points]);
  if (!gain) return null;
  return (
    <div role="status" className="points-fly pointer-events-none fixed left-1/2 top-24 z-40 flex -translate-x-1/2 items-center gap-2 rounded-full bg-gold px-5 py-2 text-lg font-bold text-on-gold shadow-[0_4px_0_var(--color-gold-edge)]">
      <Star className="size-5 fill-current" aria-hidden="true" /> +{gain} ашылым
    </div>
  );
}
