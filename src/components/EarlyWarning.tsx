import Link from "next/link";
import { BellRing } from "lucide-react";
import { sql } from "@/lib/db";
import { earlyWarning, type Trend } from "@/lib/term";

/** Ерте ескерту: who slid in the last two weeks or went quiet, so the teacher can step in early. */
export async function EarlyWarning({ classId }: { classId: string }) {
  const rows = await sql<Trend[]>`
    with pct as (
      select s.student_id, s.submitted_at,
        100.0 * (select coalesce(sum(v::int), 0) from jsonb_each_text(s.auto_scores || s.teacher_scores) as e(k, v))
          / nullif((select sum(points) from tasks t where t.set_id = a.set_id), 0) as p
      from submissions s join assignments a on a.id = s.assignment_id where a.class_id = ${classId} and a.kind = 'tasks'
    )
    select p.id, p.full_name as name,
      (select round(avg(x.p))::int from pct x where x.student_id = p.id and x.submitted_at >= now() - interval '14 days') as recent,
      (select round(avg(x.p))::int from pct x where x.student_id = p.id and x.submitted_at < now() - interval '14 days' and x.submitted_at >= now() - interval '28 days') as before,
      (select (current_date - max(l.at)::date)::int from points_log l where l.student_id = p.id) as idle
    from class_members m join profiles p on p.id = m.student_id where m.class_id = ${classId} order by p.full_name`;
  const flagged = earlyWarning(rows);
  if (!flagged.length) return null;
  return (
    <section className="card border-2 border-gold" aria-labelledby="early">
      <h2 id="early" className="flex items-center gap-2 text-xl font-bold"><BellRing className="size-5 text-gold-2" aria-hidden="true" /> Ерте ескерту</h2>
      <p className="mb-3 mt-1 text-sm text-muted">Соңғы екі аптада нәтижесі 15 пайыздан көп төмендеген не 14 күн бойы ештеңе жасамаған оқушылар. Бір ауыз сөз көп нәрсені өзгертеді.</p>
      <ul className="flex flex-wrap gap-2">
        {flagged.map((f) => (
          <li key={f.id}>
            <Link href={`/mugalim/oqushy/${f.id}`} data-nav="forward" className="flex flex-col rounded-2xl bg-gold-soft px-4 py-2 text-sm hover:bg-accent-soft">
              <b>{f.name}</b>
              <span className="text-muted">{f.why}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
