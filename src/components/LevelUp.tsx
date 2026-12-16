"use client";
import { useEffect, useState } from "react";
import { Mascot } from "./Mascot";
import { sfx } from "./Sfx";

/**
 * The moment a student reaches a new level: Қырантай spreads its wings, ornaments fly out and the
 * dombyra plays the rising phrase of our own küy. The last level seen lives in localStorage, so it
 * shows once, on whichever page the student is when the points arrive.
 */
export function LevelUp({ userId, index, name }: { userId: string; index: number; name: string }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const key = `al_level_${userId}`;
    const seen = Number(localStorage.getItem(key) ?? -1);
    localStorage.setItem(key, String(index));
    if (seen < 0 || index <= seen) return; // the first visit only remembers the level
    // eslint-disable-next-line react-hooks/set-state-in-effect -- comparing with the browser's own storage
    setShow(true);
    sfx.level();
  }, [userId, index]);
  if (!show) return null;
  return (
    <div role="dialog" aria-modal="true" aria-labelledby="lvl-up" className="fixed inset-0 z-50 grid place-items-center bg-ink/60 p-6" onClick={() => setShow(false)}>
      <div className="level-card relative w-full max-w-sm overflow-hidden rounded-[32px] hero-bg p-8 text-center text-white" onClick={(e) => e.stopPropagation()}>
        {Array.from({ length: 12 }, (_, i) => (
          <span key={i} className="level-spark absolute left-1/2 top-1/3 size-3 rounded-sm bg-gold" style={{ "--a": `${i * 30}deg`, "--i": i } as React.CSSProperties} aria-hidden="true" />
        ))}
        <Mascot size={150} mood="celebrate" className="level-wings relative mx-auto" />
        <p className="mt-4 text-sm font-bold text-white/85">Жаңа деңгей!</p>
        <h2 id="lvl-up" className="mt-1 text-4xl font-bold text-gold">{name}</h2>
        <p className="mt-3 font-medium text-white/90">Сен енді «{name}» зерттеушісің. Қанатың қатайды — алда жаңа биік.</p>
        <button type="button" autoFocus className="btn-gold mt-6 h-12 px-8" onClick={() => setShow(false)}>
          Алға!
        </button>
      </div>
    </div>
  );
}
