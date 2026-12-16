import Link from "next/link";
import { Check, Megaphone, Target } from "lucide-react";
import { sql } from "@/lib/db";

const WEEK = sql`date_trunc('week', now() at time zone 'Asia/Almaty') at time zone 'Asia/Almaty'`;

/** Teacher's announcements from the last week and the class goal for this month. */
export async function ClassBoard({ classId }: { classId: string | null }) {
  if (!classId) return null;
  const [notes, [goal]] = await Promise.all([
    sql<{ id: string; text: string; at: string }[]>`
      select id, text, to_char(created_at at time zone 'Asia/Almaty', 'DD.MM') as at from class_notes
      where class_id = ${classId} and created_at > now() - interval '7 days' order by created_at desc limit 3`,
    sql<{ goal: number | null; got: number }[]>`
      select c.goal, coalesce((select sum(l.points)::int from points_log l join class_members m on m.student_id = l.student_id
        where m.class_id = c.id and l.at >= date_trunc('month', now() at time zone 'Asia/Almaty') at time zone 'Asia/Almaty'), 0) as got
      from classes c where c.id = ${classId}`,
  ]);
  if (!notes.length && !goal?.goal) return null;
  const pct = goal?.goal ? Math.min(100, Math.round((100 * goal.got) / goal.goal)) : 0;
  return (
    <>
      {notes.map((n) => (
        <section key={n.id} className="card flex gap-3 bg-accent-soft" aria-label="Мұғалімнің хабарландыруы">
          <Megaphone className="size-6 shrink-0 text-primary" aria-hidden="true" />
          <p className="text-sm font-medium">
            {n.text} <span className="text-muted">· {n.at}</span>
          </p>
        </section>
      ))}
      {goal?.goal ? (
        <section className="card" aria-labelledby="goal">
          <h2 id="goal" className="flex items-center gap-2 text-lg font-bold">
            <Target className="size-5 text-gold-2" aria-hidden="true" /> Сыныптың айлық мақсаты
          </h2>
          <p className="mt-1 text-sm text-muted">Бүкіл сыныптың осы айдағы ашылымы: {goal.got} / {goal.goal}</p>
          <div className="mt-3 h-4 overflow-hidden rounded-full bg-gold-soft" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Мақсатқа жету">
            <div className="h-full rounded-full bg-gold" style={{ width: `${pct}%` }} />
          </div>
          {pct >= 100 && <p className="mt-2 text-sm font-bold text-green-ink">Мақсат орындалды! Мұғалімнен сыйлық сұраңдар.</p>}
        </section>
      ) : null}
    </>
  );
}

/** Three small missions that renew every Monday. */
export async function WeekMissions({ studentId }: { studentId: string }) {
  const [m] = await sql<{ words: number; olen: boolean; quiz: boolean }[]>`
    select (select count(*)::int from words where student_id = ${studentId} and added_at >= ${WEEK}) as words,
      exists (select 1 from lab_works where student_id = ${studentId} and kind = 'olen' and updated_at >= ${WEEK}) as olen,
      exists (select 1 from quiz_results where student_id = ${studentId} and updated_at >= ${WEEK}) as quiz`;
  const list = [
    { text: "Сөздікке 2 жаңа сөз қос", done: m.words >= 2, note: `${Math.min(m.words, 2)} / 2`, href: "/oqushy/sozdik" },
    { text: "Бір өлеңді өлшегішпен өлше", done: m.olen, href: "/oqushy/zertkhana/olen/abai-qys" },
    { text: "Бәйгеден не құпия шығармадан өт", done: m.quiz, href: "/oqushy/baige" },
  ];
  const all = list.every((x) => x.done);
  return (
    <section className={`card ${all ? "bg-green-soft" : ""}`} aria-labelledby="missions">
      <h2 id="missions" className="text-lg font-bold">Апталық миссиялар</h2>
      <p className="mb-3 text-sm text-muted">{all ? "Осы аптаның бәрі орындалды! Дүйсенбіде жаңасы." : "Дүйсенбі сайын жаңарады"}</p>
      <ul className="flex flex-col gap-2">
        {list.map((x) => (
          <li key={x.text}>
            <Link href={x.href} className="flex items-center gap-3 rounded-2xl bg-soft p-3 text-sm font-bold hover:bg-accent-soft">
              <span className={`grid size-7 shrink-0 place-items-center rounded-full ${x.done ? "bg-green text-on-color" : "border-2 border-line"}`}>
                {x.done && <Check className="size-4" aria-label="Орындалды" />}
              </span>
              <span className={`flex-1 ${x.done ? "text-muted line-through" : ""}`}>{x.text}</span>
              {x.note && !x.done && <span className="num text-muted">{x.note}</span>}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
