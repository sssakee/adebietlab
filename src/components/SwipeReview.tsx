"use client";
import { useRef, useState, useTransition } from "react";
import { Check, ChevronRight, LoaderCircle, Minus, Plus, Sparkles } from "lucide-react";
import { confirmWork } from "@/app/mugalim/actions";
import { sfx } from "./Sfx";

export type QuickWork = { id: string; name: string; reviewed: boolean; ai: boolean; items: { id: string; prompt: string; max: number; answer: string; score: number | null; feedback: string }[] };

/**
 * Жылдам тексеру: one work at a time, made for a phone. Swipe right (or →) confirms the scores,
 * swipe left (or ←) puts the work at the end of the queue. ± change a score before confirming.
 */
export function SwipeReview({ works }: { works: QuickWork[] }) {
  const [queue, setQueue] = useState(works.filter((w) => !w.reviewed).map((w) => w.id));
  const [done, setDone] = useState(works.filter((w) => w.reviewed).length);
  const [scores, setScores] = useState<Record<string, Record<string, number>>>(() => Object.fromEntries(works.map((w) => [w.id, Object.fromEntries(w.items.map((i) => [i.id, i.score ?? 0]))])));
  const [dx, setDx] = useState(0);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const startX = useRef<number | null>(null);
  const w = works.find((x) => x.id === queue[0]);

  const confirm = () =>
    w &&
    start(async () => {
      setError("");
      const r = await confirmWork(w.id, scores[w.id]);
      if ("error" in r) return setError(r.error);
      sfx.ok();
      setDone((n) => n + 1);
      setQueue((q) => q.slice(1));
    });
  const later = () => w && setQueue((q) => (q.length > 1 ? [...q.slice(1), q[0]] : q));
  const bump = (task: string, max: number, d: number) => w && setScores((s) => ({ ...s, [w.id]: { ...s[w.id], [task]: Math.max(0, Math.min(max, (s[w.id][task] ?? 0) + d)) } }));

  if (!w)
    return (
      <section className="card flex flex-col items-center gap-3 py-10 text-center">
        <Check className="size-12 text-green-ink" aria-hidden="true" />
        <p className="text-xl font-bold">Барлық жұмыс қаралды</p>
        <p className="text-muted">Қаралған жұмыс: {done} / {works.length}</p>
      </section>
    );

  return (
    <div
      className="flex flex-col gap-4 outline-none"
      tabIndex={0}
      onKeyDown={(e) => {
        if ((e.target as HTMLElement).tagName === "TEXTAREA") return;
        if (e.key === "ArrowRight") confirm();
        if (e.key === "ArrowLeft") later();
      }}
    >
      <div className="flex items-center gap-3">
        <div className="h-3 flex-1 overflow-hidden rounded-full bg-soft" role="progressbar" aria-valuemin={0} aria-valuemax={works.length} aria-valuenow={done} aria-label="Қаралған жұмыстар">
          <div className="h-full rounded-full bg-green transition-[width]" style={{ width: `${(100 * done) / works.length}%` }} />
        </div>
        <span className="num text-sm font-bold">{done} / {works.length}</span>
      </div>
      <section
        key={w.id}
        className="card rise flex touch-pan-y select-none flex-col gap-4"
        style={{ translate: `${dx}px 0`, rotate: `${dx / 40}deg` }}
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest("button, textarea, details")) return;
          startX.current = e.clientX;
        }}
        onPointerMove={(e) => startX.current !== null && setDx(e.clientX - startX.current)}
        onPointerUp={() => {
          if (startX.current === null) return;
          startX.current = null;
          if (dx > 110) confirm();
          else if (dx < -110) later();
          setDx(0);
        }}
        onPointerCancel={() => ((startX.current = null), setDx(0))}
        aria-label={`${w.name}: жұмыс`}
      >
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-xl font-bold">{w.name}</h2>
          {w.ai && <span className="tag gap-1 bg-violet-soft text-violet"><Sparkles className="size-3.5" aria-hidden="true" /> ЖИ бағалады</span>}
        </div>
        {w.items.map((i) => (
          <div key={i.id} className="flex flex-col gap-2 border-t border-line pt-3">
            <p className="text-sm font-bold text-muted">{i.prompt}</p>
            <blockquote className="max-h-60 overflow-y-auto whitespace-pre-wrap rounded-2xl bg-soft p-3">{i.answer}</blockquote>
            {i.feedback && <p className="rounded-2xl bg-violet-faint p-3 text-sm">{i.feedback}</p>}
            <div className="flex items-center gap-2">
              <span className="font-bold">Балл</span>
              <button type="button" className="btn-ghost size-11 px-0" onClick={() => bump(i.id, i.max, -1)} aria-label="Балды азайту"><Minus className="size-4" aria-hidden="true" /></button>
              <span className="num w-14 text-center text-xl font-bold">{scores[w.id][i.id]} / {i.max}</span>
              <button type="button" className="btn-ghost size-11 px-0" onClick={() => bump(i.id, i.max, 1)} aria-label="Балды көбейту"><Plus className="size-4" aria-hidden="true" /></button>
            </div>
          </div>
        ))}
      </section>
      {error && <p role="alert" className="font-bold text-red-ink">{error}</p>}
      <div className="sticky bottom-20 grid grid-cols-2 gap-3 lg:bottom-4">
        <button type="button" className="btn-ghost h-14" onClick={later} disabled={queue.length < 2 || pending}>
          Кейін <ChevronRight className="size-5" aria-hidden="true" />
        </button>
        <button type="button" className="btn-primary h-14" onClick={confirm} disabled={pending}>
          {pending ? <LoaderCircle className="size-5 animate-spin" aria-hidden="true" /> : <Check className="size-5" aria-hidden="true" />} Растау
        </button>
      </div>
      <p className="text-center text-xs text-muted">Оңға сырғыт не → — растау, солға не ← — кейінге қалдыру. Балды өзгертсеңіз, баға сіздікі болып сақталады.</p>
    </div>
  );
}
