"use client";
import { syllabify } from "@/lib/poem";

const WORD = /([А-Яа-яӘәҒғҚқҢңӨөҰұҮүҺһІіЁё]+)/;

/** Syllables of a line as separate chips. */
export function syllableParts(line: string) {
  return line.split(WORD).map((part, i) => (i % 2 ? syllabify(part) : part));
}

/**
 * A line with every syllable in its own chip; they drop in one by one. `active` lights the syllable
 * being sounded, `rhyme` colours the last word.
 */
export function SyllableLine({ line, active = -1, rhyme }: { line: string; active?: number; rhyme?: string }) {
  const parts = syllableParts(line);
  const lastWord = parts.findLastIndex((p) => Array.isArray(p));
  let n = 0;
  return (
    <span className="leading-loose">
      {parts.map((p, i) =>
        typeof p === "string" ? (
          <span key={i}>{p}</span>
        ) : (
          <span key={i} className={`inline-flex gap-0.5 rounded-lg ${i === lastWord && rhyme ? rhyme : ""}`}>
            {p.map((s) => {
              const k = n++;
              return (
                <span key={k} className={`syl ${k === active ? "syl-on" : ""}`} style={{ "--i": k } as React.CSSProperties}>
                  {s}
                </span>
              );
            })}
          </span>
        ),
      )}
    </span>
  );
}
