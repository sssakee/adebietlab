import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Bot } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { sql } from "@/lib/db";
import { levelFor } from "@/lib/grading";
import { groupSkills, scored } from "@/lib/skills";
import { PageHead } from "@/components/PageHead";
import { SkillRosette } from "@/components/SkillRosette";
import { PinReset } from "@/components/ClassTools";

export const metadata = { title: "Оқушы профилі" };

const LAB: Record<string, string> = {
  olen: "Өлең өлшегіш",
  char_map: "Кейіпкер картасы",
  egerde: "«Егер...»",
  zheli: "Оқиға желісі",
  soni: "Соңын өзгерту",
  hat: "Кейіпкерге хат",
};

export default async function StudentProfile({
  params,
}: PageProps<"/mugalim/oqushy/[id]">) {
  const u = await requireRole("teacher");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [p] = await sql<
    {
      full_name: string;
      points: number;
      class_name: string;
      inclusive: boolean;
      last: string | null;
    }[]
  >`
    select p.full_name, p.points, c.name as class_name, m.inclusive,
      (select to_char(max(at) at time zone 'Asia/Almaty', 'DD.MM.YYYY') from points_log where student_id = p.id) as last
    from profiles p join class_members m on m.student_id = p.id join classes c on c.id = m.class_id
    where p.id = ${id} and c.teacher_id = ${u.id} limit 1`;
  if (!p) notFound();
  const [subs, skills, labs, weeks] = await Promise.all([
    sql<
      {
        id: string;
        title: string;
        at: string;
        got: number;
        max: number;
        ai_graded: boolean;
        feedback: string;
      }[]
    >`
      select s.id, coalesce(ts.title, 'Тапсырма') as title, to_char(s.submitted_at at time zone 'Asia/Almaty', 'DD.MM') as at, s.ai_graded, s.feedback,
        (select coalesce(sum(coalesce((s.auto_scores || s.teacher_scores)->>t.id::text, '0')::int), 0)::int from tasks t where t.set_id = a.set_id) as got,
        (select coalesce(sum(t.points), 0)::int from tasks t where t.set_id = a.set_id) as max
      from submissions s join assignments a on a.id = s.assignment_id left join task_sets ts on ts.id = a.set_id
      where s.student_id = ${id} order by s.submitted_at desc limit 20`,
    sql<{ skill: string; pct: number; n: number }[]>`
      select skill, round(100.0 * sum(got) / nullif(sum(max), 0))::int as pct, count(*)::int as n
      from (${scored(sql`select ${id}::uuid`)}) x group by skill having sum(max) > 0`,
    sql<
      { kind: string; n: number }[]
    >`select kind, count(*)::int as n from lab_works where student_id = ${id} group by kind order by n desc`,
    // Discoveries per week for the last six weeks, oldest first: the trend at a glance.
    sql<{ wk: string; pts: number }[]>`
      select to_char(w, 'DD.MM') as wk, coalesce((select sum(points)::int from points_log where student_id = ${id}
        and at >= w and at < w + interval '7 days'), 0) as pts
      from generate_series(date_trunc('week', now()) - interval '5 weeks', date_trunc('week', now()), interval '1 week') w`,
  ]);
  const top = Math.max(1, ...weeks.map((w) => w.pts));
  const avg = subs.length
    ? Math.round(
        (100 * subs.reduce((n, s) => n + s.got, 0)) /
          Math.max(
            1,
            subs.reduce((n, s) => n + s.max, 0),
          ),
      )
    : null;

  return (
    <div className="flex flex-col gap-6">
      <Link
        href="/mugalim/synyptar"
        data-nav="back"
        className="flex items-center gap-2 self-start font-bold text-primary"
      >
        <ArrowLeft className="size-5" aria-hidden="true" /> Сыныптарым
      </Link>
      <PageHead
        title={p.full_name}
        sub={`${p.class_name} · ${levelFor(p.points).name} зерттеуші${p.inclusive ? " · инклюзивті" : ""}${p.last ? ` · соңғы әрекет: ${p.last}` : ""}`}
        stats={[
          ["Ашылым", p.points],
          ["Тапсырма", subs.length],
          ["Орташа балл, %", avg ?? 0],
        ]}
      />
      <section className="card" aria-labelledby="sk">
        <h2 id="sk" className="mb-4 text-xl font-bold">
          Дағдылар
        </h2>
        <SkillRosette scores={groupSkills(skills)} />
      </section>
      <div className="grid gap-6 lg:grid-cols-3">
        <section className="card" aria-labelledby="wk">
          <h2 id="wk" className="mb-4 text-xl font-bold">
            Апталық белсенділік
          </h2>
          <ol
            className="flex h-36 items-end gap-3"
            aria-label="Соңғы алты аптадағы ашылымдар"
          >
            {weeks.map((w) => (
              <li
                key={w.wk}
                className="flex flex-1 flex-col items-center gap-1"
              >
                <span className="num text-sm font-bold">{w.pts}</span>
                <span
                  className="w-full rounded-t-lg bg-primary"
                  style={{ height: `${Math.max(4, (w.pts / top) * 96)}px` }}
                  aria-hidden="true"
                />
                <span className="text-xs text-muted">{w.wk}</span>
              </li>
            ))}
          </ol>
        </section>
        <section className="card" aria-labelledby="lb">
          <h2 id="lb" className="mb-3 text-xl font-bold">
            Зертхана
          </h2>
          {labs.length ? (
            <ul className="flex flex-wrap gap-2">
              {labs.map((l) => (
                <li key={l.kind} className="tag bg-soft">
                  {LAB[l.kind] ?? l.kind}: <b className="num ml-1">{l.n}</b>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-muted">Зертхана құралдарын әлі қолданбаған.</p>
          )}
        </section>
        <section
          className="card flex flex-wrap items-center justify-between gap-3"
          aria-labelledby="pin"
        >
          <div>
            <h2 id="pin" className="text-xl font-bold">
              PIN
            </h2>
            <p className="text-sm text-muted">
              Оқушы PIN-ін ұмытса, жаңасын жасаңыз.
            </p>
          </div>
          <PinReset studentId={id} name={p.full_name} />
        </section>
      </div>
      <section className="card" aria-labelledby="sb">
        <h2 id="sb" className="mb-4 text-xl font-bold">
          Тапсырған жұмыстары
        </h2>
        {subs.length ? (
          <ul className="flex flex-col gap-3">
            {subs.map((s) => (
              <li key={s.id}>
                <Link
                  href={`/mugalim/natizheler/${s.id}`}
                  className="flex flex-wrap items-center gap-3 rounded-2xl bg-soft p-4 hover:bg-accent-soft"
                >
                  <span className="num grid size-14 place-items-center rounded-2xl bg-surface text-lg font-bold">
                    {s.max ? Math.round((100 * s.got) / s.max) : 0}%
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-bold">
                      {s.title}{" "}
                      <span className="text-sm font-medium text-muted">
                        · {s.at} · {s.got} / {s.max}
                      </span>
                    </span>
                    {s.feedback && (
                      <span className="block truncate text-sm text-muted">
                        {s.feedback}
                      </span>
                    )}
                  </span>
                  {s.ai_graded && (
                    <span className="tag gap-1 bg-accent-soft text-sm">
                      <Bot className="size-4" aria-hidden="true" /> ЖИ тексерді
                    </span>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted">Әзірге тапсырған жұмыс жоқ.</p>
        )}
      </section>
    </div>
  );
}
