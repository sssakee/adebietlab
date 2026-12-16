"use client";
import { useActionState, useState, useTransition } from "react";
import { Gift, LoaderCircle } from "lucide-react";
import { answerClassQuestion, claimReward, proposeQuestion } from "@/app/oqushy/actions";
import { playSfx, sfx } from "./Sfx";

export function ClaimButton({ id, can }: { id: string; can: boolean }) {
  const [msg, setMsg] = useState("");
  const [pending, start] = useTransition();
  return (
    <span className="flex flex-col items-end gap-1">
      <button type="button" className="btn-gold min-h-10 px-4 text-sm" disabled={!can || pending} onClick={() => start(async () => {
        const r = await claimReward(id);
        setMsg(r.ok ?? r.error ?? "");
        if (r.ok) sfx.ok();
      })}>
        {pending ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : <Gift className="size-4" aria-hidden="true" />} Алу
      </button>
      {msg && <span role="status" className="text-xs font-bold">{msg}</span>}
    </span>
  );
}

type Q = { id: string; q: string; options: string[]; author: string };

/** Classmates' approved questions, one at a time; each can be answered once. */
export function ClassQuiz({ questions }: { questions: Q[] }) {
  const [i, setI] = useState(0);
  const [res, setRes] = useState<{ pick: number; right: number; ok: boolean } | null>(null);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const q = questions[i];
  if (!q) return <p className="rounded-2xl bg-soft p-4 text-muted">Сыныптастарыңның барлық сұрағына жауап бердің. Жаңасын өзің құр!</p>;
  return (
    <div className="flex flex-col gap-3" aria-live="polite">
      <p className="text-xs font-bold text-muted">Авторы: {q.author} · Сұрақ: {i + 1} / {questions.length}</p>
      <p className="text-lg font-bold">{q.q}</p>
      <div className="grid gap-2 sm:grid-cols-2">
        {q.options.map((o, k) => (
          <button
            key={k}
            type="button"
            disabled={!!res || pending}
            onClick={() => start(async () => {
              setError("");
              const r = await answerClassQuestion(q.id, k);
              if ("error" in r) return setError(r.error);
              setRes({ pick: k, ...r });
              playSfx(r.ok);
            })}
            className={`chip justify-start text-left ${res && k === res.right ? "react-ok border-green! bg-green-soft!" : res && k === res.pick ? "react-no border-red! bg-red-soft!" : ""}`}
          >
            {o}
          </button>
        ))}
      </div>
      {error && <p role="alert" className="font-bold text-red-ink">{error}</p>}
      {res && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p role="status" className="font-bold">{res.ok ? "Дұрыс! +1 ұпай" : "Қате. Дұрыс нұсқа жасылмен белгіленді."}</p>
          <button type="button" className="btn-primary" onClick={() => (setRes(null), setI(i + 1))}>Келесі</button>
        </div>
      )}
    </div>
  );
}

/** A student's own four-option question; checked by the teacher before the class plays it. */
export function QuestionForm() {
  const [state, action, pending] = useActionState(proposeQuestion, undefined);
  const v = state?.values ?? {};
  return (
    <form action={action} key={state?.ok ? "sent" : JSON.stringify(v)} className="flex flex-col gap-3">
      <div>
        <label htmlFor="sq" className="label">Сұрағың</label>
        <input id="sq" name="q" maxLength={300} defaultValue={v.q} className="field" placeholder="Мысалы: «Қыз Жібек» жырында Төлеген қай елден шыққан?" />
      </div>
      <fieldset className="grid gap-2 sm:grid-cols-2">
        <legend className="label">Төрт нұсқа · дұрысын белгіле</legend>
        {[0, 1, 2, 3].map((k) => (
          <div key={k} className="flex items-center gap-2">
            <input type="radio" name="answer" value={k} defaultChecked={v.answer === String(k)} aria-label={`${k + 1}-нұсқа дұрыс`} className="size-5 shrink-0 accent-green" />
            <input name={`o${k}`} maxLength={120} defaultValue={v[`o${k}`]} className="field" aria-label={`${k + 1}-нұсқа`} />
          </div>
        ))}
      </fieldset>
      <button className="btn-primary h-12 self-start px-6" disabled={pending}>{pending && <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />} Мұғалімге жіберу</button>
      {state?.error && <p role="alert" className="font-bold text-red-ink">{state.error}</p>}
      {state?.ok && <p role="status" className="font-bold text-green-ink">{state.ok}</p>}
    </form>
  );
}
