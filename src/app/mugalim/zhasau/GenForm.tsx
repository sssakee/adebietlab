"use client";
import { useActionState } from "react";
import { generateTasks } from "../actions";
import { FilePick } from "@/components/FilePick";
import { FINAL_KINDS, FINAL_LABEL, SET_KIND_LABEL, type SetKind } from "@/lib/ai/schemas";

type Method = { id: string; name: string; description: string; own: boolean };

/**
 * One wide form, three numbered sections top to bottom, and a bar with the button that stays on screen.
 * The kind (lesson, БЖБ, ТЖБ) comes from the page, so each has its own address and only its own fields.
 */
export function GenForm({ kind, methods, works }: { kind: SetKind; methods: Method[]; works: { id: string; label: string }[] }) {
  const [state, action, pending] = useActionState(generateTasks, undefined);
  const v = state?.values ?? {};
  const summative = kind !== "lesson";
  return (
    <form action={action} key={JSON.stringify(v)} className="flex flex-col gap-6">
      <input type="hidden" name="kind" value={kind} />

      <section className="card flex flex-col gap-5" aria-labelledby="mat">
        <h2 id="mat" className="flex items-center gap-3 text-xl font-bold"><Step n={1} /> Материал</h2>
        <div className="grid gap-5 lg:grid-cols-[1fr_minmax(0,380px)]">
          <div>
            <label htmlFor="text" className="label">Мәтінді қойыңыз</label>
            <textarea id="text" name="text" rows={8} maxLength={30000} defaultValue={v.text} className="field" placeholder="Сабаққа арналған үзінді, мақала немесе түсіндірме…" />
          </div>
          <div className="flex flex-col gap-5">
            <FilePick id="file" name="file" accept=".txt,.docx,.pdf,image/*" label="немесе файл жүктеңіз: TXT, DOCX, PDF не оқулық бетінің суреті" />
            <div>
              <label htmlFor="work" className="label">немесе кітапханадан шығарма таңдаңыз</label>
              <select id="work" name="work_id" className="field" defaultValue={v.work_id ?? ""}>
                <option value="">— таңдалмаған —</option>
                {works.map((w) => <option key={w.id} value={w.id}>{w.label}</option>)}
              </select>
            </div>
            <p className="text-sm text-muted">Бірнешеуі толтырылса, алдымен файл, сосын мәтін алынады.</p>
          </div>
        </div>
      </section>

      <section className="card flex flex-col gap-5" aria-labelledby="met">
        <h2 id="met" className="flex items-center gap-3 text-xl font-bold"><Step n={2} /> Әдіс</h2>
        <fieldset>
          <legend className="sr-only">Әдіс</legend>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {methods.map((m, i) => (
              <label key={m.id} className="chip h-full cursor-pointer flex-col items-start justify-start gap-1 py-4">
                <input type="radio" name="method_id" value={m.id} defaultChecked={v.method_id ? v.method_id === m.id : i === 0} className="sr-only" />
                <span>{m.name}{m.own && <span className="tag ml-2 bg-violet-soft text-violet">өз әдісім</span>}</span>
                <span className="text-xs font-medium text-muted">{m.description}</span>
              </label>
            ))}
          </div>
        </fieldset>
      </section>

      <section className="card flex flex-col gap-5" aria-labelledby="par">
        <h2 id="par" className="flex items-center gap-3 text-xl font-bold"><Step n={3} /> Баптау</h2>
        <div className="grid gap-5 md:grid-cols-2">
          <div>
            <label htmlFor="title" className="label">Жинақ атауы</label>
            <input id="title" name="title" maxLength={120} defaultValue={v.title} className="field" placeholder={summative ? "Мысалы: 2-бөлім. Абай лирикасы" : "Мысалы: Абай, «Қыс»: кейіптеу"} />
          </div>
          <div>
            <label htmlFor="obj" className="label">Оқу мақсаты</label>
            <input id="obj" name="objective" maxLength={300} defaultValue={v.objective} className="field" placeholder="Өлеңдегі кейіптеуді табу" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="grade" className="label">Сынып</label>
              <select id="grade" name="grade" className="field px-3" defaultValue={v.grade || "7"}>
                {[5, 6, 7, 8, 9, 10, 11].map((g) => <option key={g}>{g}</option>)}
              </select>
            </div>
            {summative ? (
              <input type="hidden" name="level" value="B" />
            ) : (
              <div>
                <label htmlFor="level" className="label">Деңгей</label>
                <select id="level" name="level" className="field px-3" defaultValue={v.level || "B"}>
                  <option>A</option><option>B</option><option>C</option>
                </select>
              </div>
            )}
            <div>
              <label htmlFor="count" className="label">Тапсырма саны</label>
              <input id="count" name="count" type="number" min={1} max={10} defaultValue={v.count || (summative ? 6 : 5)} className="field px-3" />
            </div>
          </div>
          {summative && (
            <div>
              <label htmlFor="final" className="label">Соңғы тапсырма</label>
              <select id="final" name="final" className="field" defaultValue={v.final || "auto"}>
                {FINAL_KINDS.map((k) => <option key={k} value={k}>{FINAL_LABEL[k]}</option>)}
              </select>
              <p className="mt-1 text-xs text-muted">Деңгейлер аралас болады, әр тапсырмаға дескриптор жазылады. Прозаға эссе, өлеңге талдау лайық.</p>
            </div>
          )}
          <label className="chip cursor-pointer items-start gap-3 py-3 md:col-span-2">
            <input type="checkbox" name="inclusive" defaultChecked={v.inclusive === "on"} className="mt-1 size-5 shrink-0 accent-primary" />
            <span>
              Инклюзивті нұсқа
              <span className="block text-xs font-medium text-muted">Ерекше білім беру қажеттілігі бар оқушыға: қысқа шарт, аз нұсқа, тірек сөздер мен кеңес.</span>
            </span>
          </label>
        </div>
      </section>

      <div className="sticky bottom-20 z-10 flex flex-wrap items-center justify-between gap-3 rounded-3xl border-2 border-line bg-surface p-3 pl-5 shadow-lg lg:bottom-4">
        <p className="min-w-0 text-sm">
          <b>{SET_KIND_LABEL[kind].full}</b>
          <span className="block text-muted">ЖИ тек сіздің материалға сүйенеді, бекітпейінше оқушы көрмейді.</span>
        </p>
        <p role="alert" aria-live="polite" className="w-full text-sm font-bold text-red-ink empty:hidden">{state?.error}</p>
        <button className="btn-primary h-14 px-8" disabled={pending}>
          {pending ? "ЖИ тапсырма жасап жатыр…" : kind === "lesson" ? "Тапсырма жасау" : `${SET_KIND_LABEL[kind].short} жасау`}
        </button>
      </div>
    </form>
  );
}

function Step({ n }: { n: number }) {
  return <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary text-base text-on-color" aria-hidden="true">{n}</span>;
}
