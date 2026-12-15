"use client";
import { useState, useTransition } from "react";
import { FileDown, NotebookPen, Printer } from "lucide-react";
import { planLesson } from "@/app/mugalim/actions";
import type { LessonPlan } from "@/lib/ai/schemas";

/** «ҚМЖ жасау»: the AI writes the short-term lesson plan around this set; the teacher reads it here and downloads it. */
export function LessonPlanMaker({ setId, grade }: { setId: string; grade: number }) {
  const [plan, setPlan] = useState<LessonPlan | null>(null);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const make = () =>
    start(async () => {
      setError("");
      const r = await planLesson(setId);
      if (r.plan) setPlan(r.plan);
      else setError(r.error ?? "ЖИ жауап бермеді.");
    });
  return (
    <section className="card flex flex-col gap-4" aria-labelledby="kmzh">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="kmzh" className="flex items-center gap-2 text-xl font-bold"><NotebookPen className="size-5 text-primary" aria-hidden="true" /> Қысқа мерзімді жоспар (ҚМЖ)</h2>
          <p className="text-sm text-muted">ЖИ осы жинақтың тапсырмаларымен 45 минуттық сабақ жоспарын жазады: мақсат, критерий, сабақ барысы, саралау, рефлексия.</p>
        </div>
        <button type="button" onClick={make} disabled={pending} className="btn-primary min-h-12 px-6">
          {pending ? "ЖИ жоспар жазып жатыр…" : plan ? "Қайта жасау" : "ҚМЖ жасау"}
        </button>
      </div>
      <p role="alert" aria-live="polite" className="text-sm font-bold text-red-ink empty:hidden">{error}</p>
      {plan && (
        <div className="pop flex flex-col gap-4">
          <dl className="grid gap-x-6 gap-y-3 rounded-2xl bg-soft p-4 text-sm md:grid-cols-[200px_1fr]">
            <dt className="font-bold">Тақырыбы</dt><dd>{plan.topic}</dd>
            <dt className="font-bold">Оқу мақсаттары</dt><dd>{plan.objectives.join("; ")}</dd>
            <dt className="font-bold">Сабақ мақсаты</dt>
            <dd>Барлығы: {plan.goals.all}<br />Көпшілігі: {plan.goals.most}<br />Кейбірі: {plan.goals.some}</dd>
            <dt className="font-bold">Бағалау критерийлері</dt><dd>{plan.criteria.join("; ")}</dd>
            <dt className="font-bold">Тілдік мақсат</dt><dd>{plan.language}</dd>
            <dt className="font-bold">Құндылықтар</dt><dd>{plan.values}</dd>
          </dl>
          <ol className="flex flex-col gap-3">
            {plan.stages.map((s, i) => (
              <li key={i} className="grid gap-3 rounded-2xl border-2 border-line p-4 md:grid-cols-[140px_1fr_1fr]">
                <p className="font-bold">{s.stage}<span className="tag mt-1 block w-fit bg-accent-soft text-primary-dark">{s.minutes} мин</span></p>
                <p className="text-sm"><b className="block text-muted">Мұғалім</b>{s.teacher}</p>
                <p className="text-sm"><b className="block text-muted">Оқушы</b>{s.students}<span className="mt-2 block text-xs text-muted">Бағалау: {s.assessment} · Ресурс: {s.resources}</span></p>
              </li>
            ))}
          </ol>
          <p className="text-sm"><b>Саралау: </b>{plan.differentiation}</p>
          <p className="text-sm"><b>Рефлексия: </b>{plan.reflection}</p>
          <div className="flex flex-wrap gap-2">
            {(["docx", "pdf"] as const).map((f) => (
              <form key={f} method="post" action="/mugalim/bank/kmzh" target={f === "pdf" ? "_blank" : undefined}>
                <input type="hidden" name="plan" value={JSON.stringify(plan)} />
                <input type="hidden" name="grade" value={grade} />
                <input type="hidden" name="f" value={f} />
                <button className="btn-ghost min-h-11 gap-2 px-4 text-sm">
                  {f === "docx" ? <><FileDown className="size-4" aria-hidden="true" /> Word</> : <><Printer className="size-4" aria-hidden="true" /> PDF / басып шығару</>}
                </button>
              </form>
            ))}
          </div>
          <p className="text-xs text-muted">ЖИ жазған жоспарды сабаққа дейін тексеріп, қажет болса Word-та түзетіңіз.</p>
        </div>
      )}
    </section>
  );
}
