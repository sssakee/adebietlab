"use client";
import { useActionState } from "react";
import { importStudents, type ImportState } from "@/app/mugalim/actions";
import { PrintButton } from "./PrintButton";
import { Submit } from "./Submit";

/** Paste the class list from Excel: every new name gets a PIN, shown once on a sheet to print and cut. */
export function ImportStudents({ classId, className, code }: { classId: string; className: string; code: string }) {
  const [state, action] = useActionState<ImportState, FormData>(importStudents.bind(null, classId), undefined);
  return (
    <div className="flex flex-col gap-3">
      <form action={action} className="flex flex-col gap-2 print:hidden">
        <label htmlFor={`imp-${classId}`} className="label">Excel-ден аты-жөні бағанын көшіріп қойыңыз (бір жолға бір оқушы)</label>
        <textarea id={`imp-${classId}`} name="names" rows={5} defaultValue={state?.text} className="field" placeholder={"Айару Сапарова\nДана Ермекова\nМирас Ахметов"} />
        <Submit className="btn-primary self-start">Оқушыларды қосу</Submit>
        {state?.error && <p role="alert" className="font-bold text-red-ink">{state.error}</p>}
      </form>
      {state?.added && (
        <div className="flex flex-col gap-3" role="status">
          <p className="font-bold text-green-ink print:hidden">
            ✓ Қосылды: {state.added.length}.{state.skipped?.length ? ` Сыныпта бұрыннан бар: ${state.skipped.join(", ")}.` : ""} PIN тек қазір көрінеді: парақты басып шығарып, қиып таратыңыз.
          </p>
          <div className="print:hidden"><PrintButton /></div>
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {state.added.map((a) => (
              <li key={a.name} className="break-inside-avoid rounded-2xl border-2 border-dashed border-line p-3 text-sm">
                <p className="font-bold">{a.name}</p>
                <p>Сынып: {className} · Код: <b className="num tracking-widest">{code}</b></p>
                <p>PIN: <b className="num text-lg tracking-[0.3em]">{a.pin}</b></p>
                <p className="text-xs text-muted">Кіру: /kiru → «Оқушы»</p>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
