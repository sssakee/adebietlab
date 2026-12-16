"use client";
import { useEffect, useState, useTransition } from "react";
import { History, LoaderCircle } from "lucide-react";
import { answerRedo, redoQuestions, type RedoItem, type RedoQuestion } from "@/app/oqushy/baige/actions";
import { playSfx } from "./Sfx";

const KEY = "al_redo";

/** Called by the quiz: remembers which questions were missed, so they can come back tomorrow. */
export function rememberMissed(items: RedoItem[]) {
  try {
    const old: RedoItem[] = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    const seen = new Set(old.map((x) => `${x.key}:${x.seed}:${x.i}`));
    const next = [...old, ...items.filter((x) => !seen.has(`${x.key}:${x.seed}:${x.i}`))].slice(-30);
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {}
}

/** «Екінші мүмкіндік»: yesterday's missed questions, one try each, a discovery for each right answer. */
export function SecondChance() {
  const [list, setList] = useState<RedoQuestion[] | null>(null);
  const [res, setRes] = useState<Record<number, { pick: number; ok: boolean; answer: number }>>({});
  const [pending, start] = useTransition();

  useEffect(() => {
    let items: RedoItem[] = [];
    try {
      items = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    } catch {}
    if (!items.length) return;
    redoQuestions(items).then(setList).catch(() => setList([]));
  }, []);

  if (!list?.length) return null;
  return (
    <section className="card bg-violet-faint" aria-labelledby="redo">
      <h2 id="redo" className="flex items-center gap-2 text-xl font-bold">
        <History className="size-6 text-violet" aria-hidden="true" /> Екінші мүмкіндік
      </h2>
      <p className="mb-4 mt-1 text-sm text-muted">Бұрын қате кеткен сұрақтар. Әрқайсысына бір әрекет, дұрыс жауапқа +1 ашылым.</p>
      <ol className="flex flex-col gap-4">
        {list.map((q, n) => {
          const r = res[n];
          return (
            <li key={`${q.key}${q.seed}${q.i}`}>
              <p className="mb-2 font-bold">{q.q}</p>
              <div className="grid gap-2 sm:grid-cols-2">
                {q.options.map((o, k) => (
                  <button
                    key={k}
                    type="button"
                    disabled={!!r || pending}
                    className={`chip min-h-12 justify-start text-left ${r && k === r.answer ? "border-green! bg-green-soft!" : r && k === r.pick ? "border-red! bg-red-soft!" : ""}`}
                    onClick={() =>
                      start(async () => {
                        const a = await answerRedo(q, k);
                        if ("error" in a) return;
                        playSfx(a.ok);
                        setRes((x) => ({ ...x, [n]: { pick: k, ...a } }));
                      })
                    }
                  >
                    {o}
                  </button>
                ))}
              </div>
              {r && <p role="status" className={`mt-2 text-sm font-bold ${r.ok ? "text-green-ink" : "text-red-ink"}`}>{r.ok ? "Дұрыс! +1 ашылым" : "Бұл жолы да қате. Шығарма бетін қайта оқып шық."}</p>}
            </li>
          );
        })}
      </ol>
      {pending && <LoaderCircle className="mt-3 size-5 animate-spin text-violet" aria-hidden="true" />}
    </section>
  );
}
