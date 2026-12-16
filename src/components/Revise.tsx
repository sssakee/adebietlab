"use client";
import { useState, useTransition } from "react";
import { LoaderCircle, PenLine, TrendingUp } from "lucide-react";
import { reviseAnswer, type ReviseResult } from "@/app/oqushy/tapsyrmalar/actions";
import { playSfx } from "./Sfx";

/** «Жақсартып жаз»: one rewrite of an open answer after the AI comment, with the before / after score. */
export function Revise({ assignmentId, taskId, answer, max }: { assignmentId: string; taskId: string; answer: string; max: number }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState(answer);
  const [res, setRes] = useState<ReviseResult>();
  const [pending, start] = useTransition();
  if (res && "after" in res)
    return (
      <div className="pop mt-2 rounded-xl bg-surface p-3 text-sm" aria-live="polite">
        <p className="flex items-center gap-2 font-bold">
          <TrendingUp className="size-4 text-green-ink" aria-hidden="true" /> Бұрын: {res.before} / {max} → Кейін: {res.after} / {max}
          {res.after > res.before && <span className="text-green-ink">(+{res.after - res.before})</span>}
        </p>
        {res.feedback && <p className="mt-1">ЖИ: {res.feedback}</p>}
      </div>
    );
  if (!open)
    return (
      <button type="button" className="chip mt-2 gap-1.5 text-sm" onClick={() => setOpen(true)}>
        <PenLine className="size-4" aria-hidden="true" /> Жақсартып жаз (бір мүмкіндік)
      </button>
    );
  return (
    <form
      className="mt-2 flex flex-col gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await reviseAnswer(assignmentId, taskId, text);
          setRes(r);
          if ("after" in r) playSfx(r.after > r.before);
        });
      }}
    >
      <label htmlFor={`rv-${taskId}`} className="text-sm font-bold">ЖИ пікірін ескеріп, жауабыңды қайта жаз</label>
      <textarea id={`rv-${taskId}`} className="field" rows={4} maxLength={4000} value={text} onChange={(e) => setText(e.target.value)} />
      {res && "error" in res && <p role="alert" className="text-sm font-bold text-red-ink">{res.error}</p>}
      <button className="btn-primary h-11 self-start px-5 text-sm" disabled={pending}>
        {pending && <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />} Қайта тексерту
      </button>
    </form>
  );
}
