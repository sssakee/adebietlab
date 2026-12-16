"use client";
import { useActionState } from "react";
import { NotebookPen } from "lucide-react";
import { saveReflection, type ReflectState } from "@/app/oqushy/actions";
import type { Reflect } from "@/lib/ai/schemas";
import { Submit } from "./Submit";

const QS = [
  { k: "liked", label: "Осы аптада не ұнады?", ph: "Мысалы: Қодардың бейнесін талдау" },
  { k: "hard", label: "Не қиын болды?", ph: "Мысалы: өлеңнің ұйқасын табу" },
  { k: "plan", label: "Келесі аптада не істегім келеді?", ph: "Мысалы: «Абай жолын» оқуды бастау" },
] as const;

function Tip({ tip }: { tip: Reflect }) {
  return (
    <div className="mt-4 flex flex-col gap-2" aria-live="polite">
      <p className="rounded-2xl bg-green-soft p-3 text-sm font-medium text-green-ink">{tip.praise}</p>
      <p className="rounded-2xl bg-accent-soft p-3 text-sm"><b>Келесі аптаға бір қадам:</b> {tip.task}</p>
      <p className="text-xs text-muted">{tip.why}</p>
    </div>
  );
}

/** Апталық рефлексия: written once a week (can be rewritten), the AI's small task stays on the page. */
export function Reflection({ saved, weak }: { saved: (ReflectState & { tip: Reflect }) | null; weak: string }) {
  const [s, act] = useActionState(saveReflection, saved ?? {});
  return (
    <section className="card" aria-labelledby="refl">
      <h2 id="refl" className="flex items-center gap-2 text-xl font-bold"><NotebookPen className="size-5 text-violet" aria-hidden="true" /> Апталық рефлексия</h2>
      <p className="mt-1 text-sm text-muted">Аптаңа бір минут қарап шық. ЖИ келесі аптаға бір кіші қадам ұсынады.</p>
      <form action={act} className="mt-4 grid gap-3 md:grid-cols-3">
        <input type="hidden" name="weak" value={weak} />
        {QS.map((q) => (
          <div key={q.k}>
            <label htmlFor={`r_${q.k}`} className="label">{q.label}</label>
            <textarea id={`r_${q.k}`} name={q.k} rows={2} maxLength={400} defaultValue={s[q.k] ?? ""} placeholder={q.ph} className="field" />
          </div>
        ))}
        <div className="md:col-span-3">
          <Submit className="btn-primary">{s.tip ? "Қайта жазу" : "Аптамды қорыту"}</Submit>
        </div>
      </form>
      {s.error && <p role="alert" className="mt-2 font-bold text-red-ink">{s.error}</p>}
      {s.tip && <Tip tip={s.tip} />}
    </section>
  );
}
