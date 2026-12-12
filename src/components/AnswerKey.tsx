import { CheckCircle2 } from "lucide-react";
import type { Task } from "@/lib/ai/schemas";
import { answerText, parseCriteria } from "@/lib/task-sheet";

/** The answer key and descriptor table under a task, for the teacher who checks it. */
export function AnswerKey({ t, answer = true }: { t: Pick<Task, "type" | "options" | "answer_key" | "criteria" | "points">; answer?: boolean }) {
  const r = parseCriteria(t.criteria, t.points);
  return (
    <div className="mt-3 flex flex-col gap-3 rounded-2xl border-2 border-green-soft p-4 text-sm">
      {answer && t.type !== "open" && (
        <p className="flex items-start gap-2">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-green-ink" aria-hidden="true" />
          <span><b>Дұрыс жауап:</b> {answerText(t)}</span>
        </p>
      )}
      {(r.criterion || r.level) && (
        <dl className="grid gap-1 sm:grid-cols-[auto_1fr] sm:gap-x-3">
          {r.criterion && <><dt className="font-bold">Бағалау критерийі</dt><dd>{r.criterion}</dd></>}
          {r.level && <><dt className="font-bold">Ойлау деңгейі</dt><dd>{r.level}</dd></>}
        </dl>
      )}
      <table className="w-full border-collapse">
        <caption className="sr-only">Дескрипторлар</caption>
        <thead>
          <tr className="text-left text-xs text-muted">
            <th scope="col" className="pb-1 font-bold">Дескриптор</th>
            <th scope="col" className="w-16 pb-1 text-right font-bold">Балл</th>
          </tr>
        </thead>
        <tbody>
          {r.descriptors.map((d, i) => (
            <tr key={i} className="border-t border-line">
              <td className="py-1.5 pr-3">{d.text}</td>
              <td className="num py-1.5 text-right font-bold">{d.points}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
