import { requireRole } from "@/lib/auth";
import { UndoBar } from "@/components/UndoBar";
import { sql } from "@/lib/db";
import { levelFor } from "@/lib/grading";
import { teacherClasses } from "@/lib/teacher";
import { NewClassForm } from "./NewClassForm";
import { PageHead } from "@/components/PageHead";
import { Submit } from "@/components/Submit";
import Link from "next/link";
import { Gamepad2, Target, Trash2 } from "lucide-react";
import { NoteForm } from "@/components/ClassTools";
import { ImportStudents } from "@/components/ImportStudents";
import { deleteNote, setGoal, setInclusive } from "../actions";

export const metadata = { title: "Сыныптарым" };

export default async function Classes() {
  const u = await requireRole("teacher");
  const list = await teacherClasses(u.id);
  const students = await sql<{ class_id: string; id: string; full_name: string; points: number; inclusive: boolean }[]>`
    select m.class_id, p.id, p.full_name, p.points, m.inclusive from class_members m join profiles p on p.id = m.student_id
    join classes c on c.id = m.class_id where c.teacher_id = ${u.id} order by p.full_name`;
  const [notes, goals] = await Promise.all([
    sql<{ id: string; class_id: string; text: string; at: string }[]>`
      select n.id, n.class_id, n.text, to_char(n.created_at at time zone 'Asia/Almaty', 'DD.MM HH24:MI') as at
      from class_notes n join classes c on c.id = n.class_id
      where c.teacher_id = ${u.id} and n.created_at > now() - interval '7 days' order by n.created_at desc`,
    sql<{ id: string; goal: number | null; got: number }[]>`
      select c.id, c.goal, coalesce((select sum(l.points)::int from points_log l join class_members m on m.student_id = l.student_id
        where m.class_id = c.id and l.at >= date_trunc('month', now() at time zone 'Asia/Almaty') at time zone 'Asia/Almaty'), 0) as got
      from classes c where c.teacher_id = ${u.id}`,
  ]);
  return (
    <div className="flex flex-col gap-6">
      <PageHead title="Сыныптарым" sub="Оқушылар сынып кодымен, атымен және PIN-мен қосылады." stats={[["Сынып", list.length], ["Оқушы", students.length]]} />
      <NewClassForm />
      <UndoBar teacherId={u.id} tbl="class_notes" />
      <p className="card text-sm text-muted">
        <b className="text-ink">Инклюзивті оқушы.</b> Ерекше білім беру қажеттілігі бар оқушыны «Инклюзивті» бағанынан белгілеңіз. Жинақтың инклюзивті нұсқасы болса, сыныпқа бергенде ол оқушы соны алады, қалғандары негізгі нұсқаны алады. Оған тапсырмалар ірі әріппен, бір-бірлеп ашылады. Бұл белгіні тек сіз көресіз.
      </p>
      {list.map((c) => {
        const ss = students.filter((s) => s.class_id === c.id);
        return (
          <section key={c.id} className="card" aria-labelledby={`c-${c.id}`}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 id={`c-${c.id}`} className="text-2xl font-bold">{c.name}</h2>
              <p className="rounded-2xl bg-accent-soft px-4 py-2 font-bold text-primary">
                Сынып коды: <span className="num text-xl tracking-[0.2em]">{c.join_code}</span>
              </p>
            </div>
            <div className="mt-5 grid gap-5 lg:grid-cols-[1fr_320px]">
              <div className="grid content-start gap-2">
                <NoteForm classId={c.id} />
                {notes.filter((n) => n.class_id === c.id).map((n) => (
                  <div key={n.id} className="flex items-start gap-3 rounded-2xl bg-soft p-3 text-sm">
                    <span className="flex-1">{n.text} <span className="text-muted">· {n.at}</span></span>
                    <form action={deleteNote.bind(null, n.id)}>
                      <Submit className="text-muted hover:text-red-ink" aria-label="Хабарландыруды өшіру"><Trash2 className="size-4" aria-hidden="true" /></Submit>
                    </form>
                  </div>
                ))}
              </div>
              {(() => {
                const g = goals.find((x) => x.id === c.id);
                return (
                  <form action={setGoal.bind(null, c.id)} className="grid content-start gap-2 rounded-2xl bg-gold-soft p-4">
                    <label htmlFor={`g-${c.id}`} className="label flex items-center gap-1.5"><Target className="size-4" aria-hidden="true" /> Сыныптың айлық мақсаты</label>
                    <p className="text-sm text-muted">Оқушылардың осы айдағы ортақ ашылымы: <b className="num text-ink">{g?.got ?? 0}</b>{g?.goal ? ` / ${g.goal}` : ""}. Жолақ оқушылардың басты бетінде көрінеді.</p>
                    <div className="flex gap-2">
                      <input id={`g-${c.id}`} name="goal" type="number" min={10} max={100000} defaultValue={g?.goal ?? ""} placeholder="200" className="field num w-28" />
                      <Submit className="btn-gold h-12 px-4">Сақтау</Submit>
                    </div>
                  </form>
                );
              })()}
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <Link href={`/mugalim/oiyn?c=${c.id}`} data-nav="forward" className="btn-ghost"><Gamepad2 className="size-4" aria-hidden="true" /> Сынып ойыны: рулар, сыйлық, сұрақтар</Link>
            </div>
            <details className="mt-4 rounded-2xl bg-soft p-4">
              <summary className="cursor-pointer font-bold">Тізімді Excel-ден енгізу және PIN парағы</summary>
              <div className="mt-3"><ImportStudents classId={c.id} className={c.name} code={c.join_code} /></div>
            </details>
            {ss.length ? (
              <table className="mt-4 w-full text-left">
                <caption className="sr-only">{c.name} оқушылары</caption>
                <thead className="text-sm text-muted">
                  <tr><th className="py-2 font-bold">Оқушы</th><th className="font-bold">Деңгейі</th><th className="num text-right font-bold">Ашылым</th><th className="text-right font-bold">Инклюзивті</th></tr>
                </thead>
                <tbody>
                  {ss.map((s) => (
                    <tr key={s.id} className="border-t border-line">
                      <td className="py-3 font-bold">
                        <Link href={`/mugalim/oqushy/${s.id}`} data-nav="forward" className="underline-offset-4 hover:underline">{s.full_name}</Link>
                      </td>
                      <td>{levelFor(s.points).name}</td>
                      <td className="num text-right">{s.points}</td>
                      <td className="text-right">
                        <form action={setInclusive.bind(null, c.id, s.id, !s.inclusive)}>
                          <Submit aria-pressed={s.inclusive} aria-label={`${s.full_name}: инклюзивті оқушы`}
                            className={`chip min-h-10 px-4 text-sm ${s.inclusive ? "border-primary bg-accent-soft text-primary-dark" : "text-muted"}`}>
                            {s.inclusive ? "✓ Иә" : "Жоқ"}
                          </Submit>
                        </form>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="mt-4 text-muted">Әзірге оқушы жоқ. Кодты оқушыларға беріңіз: олар /kiru бетінде «Оқушы» бөлімінен қосылады.</p>
            )}
          </section>
        );
      })}
    </div>
  );
}
