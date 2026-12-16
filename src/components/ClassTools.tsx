"use client";
import { useActionState, useState, useTransition } from "react";
import { KeyRound, LoaderCircle, Megaphone } from "lucide-react";
import { postNote, resetPin, type NoteState } from "@/app/mugalim/actions";

/** Teacher's short announcement to a class; students see it on their home page for a week. */
export function NoteForm({ classId }: { classId: string }) {
  const [state, action, pending] = useActionState<NoteState, FormData>(postNote.bind(null, classId), {});
  return (
    <form action={action} className="grid gap-2">
      <label htmlFor={`n-${classId}`} className="label flex items-center gap-1.5">
        <Megaphone className="size-4" aria-hidden="true" /> Сыныпқа хабарландыру
      </label>
      <div className="flex flex-wrap gap-2">
        <input id={`n-${classId}`} name="text" maxLength={500} defaultValue={state.text} placeholder="Ертең «Қыз Жібекті» талқылаймыз, 3-тарауды оқып келіңдер." className="field min-w-0 flex-1" />
        <button className="btn-primary h-12 px-6" disabled={pending}>
          {pending && <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />} Жариялау
        </button>
      </div>
      <p role="status" aria-live="polite" className={`text-sm font-bold ${state.error ? "text-red-ink" : "text-green-ink"}`}>
        {state.error || (state.ok && `✓ ${state.ok}`)}
      </p>
    </form>
  );
}

/** New PIN for a student who forgot theirs. It is shown once here; the site keeps only its hash. */
export function PinReset({ studentId, name }: { studentId: string; name: string }) {
  const [pin, setPin] = useState("");
  const [pending, start] = useTransition();
  return pin ? (
    <p role="status" className="rounded-2xl bg-gold-soft px-4 py-3 font-bold">
      {name}: жаңа PIN <span className="num ml-1 text-xl tracking-[0.3em]">{pin}</span>
      <span className="block text-sm font-medium text-muted">Оқушыға беріңіз: бұл PIN қайта көрсетілмейді.</span>
    </p>
  ) : (
    <button type="button" className="btn-ghost h-11 px-4 text-sm" disabled={pending} onClick={() => start(async () => setPin((await resetPin(studentId)).pin))}>
      {pending ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : <KeyRound className="size-4" aria-hidden="true" />} PIN-ді жаңарту
    </button>
  );
}
