"use client";
import { useEffect, useState } from "react";
import { SpellCheck } from "lucide-react";
import { styleNotes, type StyleNote } from "@/lib/style-check";

/** «Тіл кеңесшісі» under a text field (by id): names calques as the student types, never rewrites them. */
export function StyleHints({ target }: { target: string }) {
  const [notes, setNotes] = useState<StyleNote[]>([]);
  useEffect(() => {
    const el = document.getElementById(target) as HTMLTextAreaElement | null;
    if (!el) return;
    let t: ReturnType<typeof setTimeout>;
    const run = () => {
      clearTimeout(t);
      t = setTimeout(() => setNotes(styleNotes(el.value)), 400);
    };
    run();
    el.addEventListener("input", run);
    return () => (clearTimeout(t), el.removeEventListener("input", run));
  }, [target]);
  if (!notes.length) return null;
  return (
    <div className="mt-2 rounded-2xl bg-gold-soft p-3 text-sm" aria-live="polite">
      <p className="flex items-center gap-2 font-bold"><SpellCheck className="size-4" aria-hidden="true" /> Тіл кеңесшісі</p>
      <ul className="mt-1 flex flex-col gap-1">
        {notes.map((n) => (
          <li key={n.found}><b>«{n.found}»</b>: {n.hint}</li>
        ))}
      </ul>
    </div>
  );
}
