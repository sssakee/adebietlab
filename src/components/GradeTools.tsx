"use client";
import { useState, useTransition } from "react";
import { Check, Copy, Layers, LoaderCircle, Mail, ShieldCheck } from "lucide-react";
import { applyGroup, groupAnswers, reviewSet, termLetters, type ClusterView, type Letter } from "@/app/mugalim/actions";
import type { Review } from "@/lib/ai/schemas";

function Run({ pending, children, onClick }: { pending: boolean; children: React.ReactNode; onClick: () => void }) {
  return (
    <button type="button" className="btn-primary h-12 px-6" disabled={pending} onClick={onClick}>
      {pending && <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />} {children}
    </button>
  );
}

/** «Ұқсас жауаптар»: the class's answers to one open task in groups; one comment and score per group. */
export function ClusterTool({ assignmentId, tasks }: { assignmentId: string; tasks: { id: string; prompt: string }[] }) {
  const [task, setTask] = useState(tasks[0]?.id ?? "");
  const [data, setData] = useState<{ max: number; groups: ClusterView[] } | null>(null);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  return (
    <section className="card" aria-labelledby="cl">
      <h2 id="cl" className="flex items-center gap-2 text-xl font-bold"><Layers className="size-6 text-violet" aria-hidden="true" /> Ұқсас жауаптарды топтау</h2>
      <p className="mb-4 mt-1 text-sm text-muted">ЖИ бір сұраққа берілген жауаптарды мазмұнына қарай топтайды. Әр топқа бір пікір мен балл қойып, бір басумен бүкіл топқа қолданасыз. Оқушы аты ЖИ-ге жіберілмейді.</p>
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1">
          <label htmlFor="clt" className="label">Ашық сұрақ</label>
          <select id="clt" className="field" value={task} onChange={(e) => setTask(e.target.value)}>
            {tasks.map((t, i) => <option key={t.id} value={t.id}>{i + 1}. {t.prompt.slice(0, 90)}</option>)}
          </select>
        </div>
        <Run pending={pending} onClick={() => start(async () => {
          setError("");
          const r = await groupAnswers(assignmentId, task);
          if ("error" in r) return setError(r.error);
          setData(r.data);
        })}>Топтау</Run>
      </div>
      {error && <p role="alert" className="mt-3 font-bold text-red-ink">{error}</p>}
      {data && (
        <div className="rise mt-5 grid gap-4 md:grid-cols-2" aria-live="polite">
          {data.groups.map((g, i) => <Group key={`${task}-${i}`} g={g} max={data.max} assignmentId={assignmentId} taskId={task} />)}
        </div>
      )}
    </section>
  );
}

function Group({ g, max, assignmentId, taskId }: { g: ClusterView; max: number; assignmentId: string; taskId: string }) {
  const [score, setScore] = useState(g.score);
  const [comment, setComment] = useState(g.comment);
  const [msg, setMsg] = useState("");
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-col gap-3 rounded-2xl border-2 border-line p-4">
      <p className="font-bold">{g.label} <span className="tag ml-1 bg-soft text-ink">{g.subs.length}</span></p>
      <ul className="flex flex-col gap-1.5 text-sm">
        {g.subs.map((s) => (
          <li key={s.id}>
            <details>
              <summary className="cursor-pointer font-bold">{s.name}</summary>
              <p className="mt-1 whitespace-pre-wrap rounded-xl bg-soft p-2">{s.answer}</p>
            </details>
          </li>
        ))}
      </ul>
      <label className="label mb-0" htmlFor={`gc-${g.label}`}>Топқа пікір</label>
      <textarea id={`gc-${g.label}`} className="field text-sm" rows={3} maxLength={500} value={comment} onChange={(e) => setComment(e.target.value)} />
      <div className="flex flex-wrap items-center gap-3">
        <label htmlFor={`gs-${g.label}`} className="font-bold">Балл</label>
        <input id={`gs-${g.label}`} type="number" min={0} max={max} value={score} onChange={(e) => setScore(Number(e.target.value))} className="field num w-20" />
        <span className="text-muted">/ {max}</span>
        <button type="button" className="btn-gold ml-auto h-11 px-4" disabled={pending || !comment.trim()} onClick={() => start(async () => {
          const r = await applyGroup(assignmentId, taskId, g.subs.map((s) => s.id), score, comment);
          setMsg("error" in r ? r.error : `✓ ${r.ok} жұмысқа қойылды`);
        })}>
          {pending ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : <Check className="size-4" aria-hidden="true" />} Топқа қолдану
        </button>
      </div>
      {msg && <p role="status" className="text-sm font-bold">{msg}</p>}
    </div>
  );
}

type Kept = Review & { at?: string };

/** Екінші тексеру: the AI's second look at a generated set before it goes to a class. */
export function ReviewTool({ setId, kept }: { setId: string; kept: Kept | null }) {
  const [r, setR] = useState<Kept | null>(kept);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  return (
    <section className="card" aria-labelledby="rv">
      <h2 id="rv" className="flex items-center gap-2 text-xl font-bold"><ShieldCheck className="size-6 text-green-ink" aria-hidden="true" /> ЖИ-дің екінші тексеруі</h2>
      <p className="mb-4 mt-1 text-sm text-muted">Бекітпес бұрын ЖИ жинақты қайта қарайды: жауап кілті материалға сай ма, сұрақ екі жақты оқылмай ма, деңгейі лайық па.</p>
      <Run pending={pending} onClick={() => start(async () => {
        setError("");
        const a = await reviewSet(setId);
        if ("error" in a) return setError(a.error);
        setR(a.data);
      })}>{r ? "Қайта тексеру" : "Тексеру"}</Run>
      {error && <p role="alert" className="mt-3 font-bold text-red-ink">{error}</p>}
      {r && (
        <div className="rise mt-4 flex flex-col gap-2" aria-live="polite">
          <p className="font-bold">{r.verdict}</p>
          {r.items.length ? (
            <ul className="flex flex-col gap-2">
              {r.items.map((i, k) => (
                <li key={k} className={`rounded-2xl p-3 text-sm ${i.level === "error" ? "bg-red-soft" : "bg-gold-soft"}`}>
                  <b>{i.task}-тапсырма · {i.level === "error" ? "түзету керек" : "жақсартуға болады"}.</b> {i.issue}
                  <span className="mt-1 block"><b>Ұсыныс:</b> {i.fix}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="rounded-2xl bg-green-soft p-3 text-sm font-bold text-green-ink">✓ Мәселе табылмады.</p>
          )}
        </div>
      )}
    </section>
  );
}

/** Тоқсан соңындағы хат: a draft letter per student, to edit, copy and print. */
export function LettersTool({ classId }: { classId: string }) {
  const [letters, setLetters] = useState<Letter[] | null>(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState("");
  const [pending, start] = useTransition();
  return (
    <section className="card break-before-page" aria-labelledby="lt">
      <h2 id="lt" className="flex items-center gap-2 text-xl font-bold"><Mail className="size-6 text-primary" aria-hidden="true" /> Әр оқушыға пікір хаты</h2>
      <p className="mb-4 mt-1 text-sm text-muted print:hidden">ЖИ әр оқушының бағасы мен дағдыларына қарап 3–4 сөйлемдік жеке хат жазады. Атын ЖИ білмейді: оны сайт өзі қосады. Хатты өңдеп, көшіріп не басып шығара аласыз.</p>
      <div className="print:hidden">
        <Run pending={pending} onClick={() => start(async () => {
          setError("");
          const r = await termLetters(classId);
          if ("error" in r) return setError(r.error);
          setLetters(r.data);
        })}>{letters ? "Қайта жазу" : "Хаттарды жазу"}</Run>
      </div>
      {error && <p role="alert" className="mt-3 font-bold text-red-ink">{error}</p>}
      {letters && (
        <ul className="rise mt-5 grid gap-4 md:grid-cols-2">
          {letters.map((l, i) => (
            <li key={l.name} className="flex break-inside-avoid flex-col gap-2 rounded-2xl border-2 border-line p-4">
              <p className="font-bold">Құрметті {l.name}!</p>
              <textarea aria-label={`${l.name}: хат`} className="field min-h-32 text-sm leading-relaxed print:border-0 print:p-0" value={l.text} onChange={(e) => setLetters(letters.map((x, k) => (k === i ? { ...x, text: e.target.value } : x)))} />
              <button type="button" className="btn-ghost self-end text-sm print:hidden" onClick={() => navigator.clipboard.writeText(`Құрметті ${l.name}!\n${l.text}`).then(() => setCopied(l.name))}>
                <Copy className="size-4" aria-hidden="true" /> {copied === l.name ? "Көшірілді" : "Көшіру"}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
