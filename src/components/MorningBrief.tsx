import Link from "next/link";
import { AlarmClock, ArrowRight, ClipboardCheck, Inbox, Moon, TriangleAlert, Sunrise } from "lucide-react";
import { sql } from "@/lib/db";
import { scored } from "@/lib/skills";

type Due = { id: string; title: string; due_at: string; missing: number };
type Slipping = { id: string; full_name: string; pct: number };

/**
 * «Таңғы 5 минут»: what changed since yesterday and what needs the teacher today, on one card.
 * Plain queries, no AI: it opens instantly and costs nothing.
 */
export async function MorningBrief({ classId, students, topStruggle }: { classId: string; students: number; topStruggle?: { text: string; tool: string } }) {
  const [[fresh], due, slipping, [waiting], idle] = await Promise.all([
    sql<{ n: number; names: string[] }[]>`
      select count(*)::int as n, (array_agg(p.full_name order by s.submitted_at desc))[1:3] as names
      from submissions s join assignments a on a.id = s.assignment_id join profiles p on p.id = s.student_id
      where a.class_id = ${classId} and s.submitted_at > now() - interval '24 hours'`,
    sql<Due[]>`
      select a.id, coalesce(ts.title, w.title) as title, to_char(a.due_at, 'DD.MM') as due_at,
        (${students} - (select count(*) from submissions s where s.assignment_id = a.id))::int as missing
      from assignments a left join task_sets ts on ts.id = a.set_id left join works w on w.id = a.work_id
      where a.class_id = ${classId} and a.kind = 'tasks' and a.due_at between current_date and current_date + 3
      order by a.due_at limit 3`,
    // Early warning: under half of the points in the last two weeks of task work.
    sql<Slipping[]>`
      select p.id, p.full_name, round(100.0 * sum(x.got) / nullif(sum(x.max), 0))::int as pct
      from (${scored(sql`select student_id from class_members where class_id = ${classId}`, classId)}) x
      join profiles p on p.id = x.student_id
      where x.task is not null and exists (select 1 from submissions s join tasks t on t.set_id = (select set_id from assignments where id = s.assignment_id)
        where t.id::text = x.task and s.student_id = x.student_id and s.submitted_at > now() - interval '14 days')
      group by p.id, p.full_name having sum(x.max) > 0 and sum(x.got) * 2 < sum(x.max)
      order by pct limit 3`,
    // Work the AI could not check (personal data, AI down): it waits for the teacher.
    sql<{ n: number }[]>`
      select count(*)::int as n from submissions s join assignments a on a.id = s.assignment_id
      where a.class_id = ${classId} and s.status = 'submitted' and not s.ai_graded`,
    // Early warning: nothing done for a week.
    sql<{ full_name: string }[]>`
      select p.full_name from class_members m join profiles p on p.id = m.student_id
      where m.class_id = ${classId} and not exists (select 1 from points_log l where l.student_id = p.id and l.at > now() - interval '7 days')
        and not exists (select 1 from submissions s where s.student_id = p.id and s.submitted_at > now() - interval '7 days')
      order by p.full_name limit 6`,
  ]);
  const items = [
    {
      icon: Inbox,
      title: fresh.n ? `Соңғы тәулікте ${fresh.n} жұмыс тапсырылды` : "Соңғы тәулікте жаңа жұмыс жоқ",
      text: fresh.n ? `${fresh.names.join(", ")}${fresh.n > 3 ? " және басқалар" : ""}. ЖИ тексеріп қойды, нәтижені қарап шығыңыз.` : "Оқушылар тапсырған бойда осында көрінеді.",
      href: "/mugalim/natizheler",
      tone: "bg-accent-soft text-primary-dark",
    },
    {
      icon: AlarmClock,
      title: due.length ? `${due.length} тапсырманың мерзімі 3 күнде бітеді` : "Жақын күндерде мерзімі бітетін тапсырма жоқ",
      text: due.length ? due.map((d) => `«${d.title}» (${d.due_at}): тапсырмағаны ${Math.max(0, d.missing)}`).join("; ") : "Жаңа жинақ беруге болады.",
      href: due.length ? `/mugalim/natizheler` : "/mugalim/zhasau",
      tone: "bg-gold-soft text-ink",
    },
    {
      icon: TriangleAlert,
      title: slipping.length ? `${slipping.length} оқушыға көмек керек` : "Артта қалып жатқан оқушы жоқ",
      text: slipping.length ? `${slipping.map((s) => `${s.full_name} (${s.pct}%)`).join(", ")}: соңғы екі аптада балдың жартысынан азын алды.` : "Соңғы екі аптада бәрі балдың жартысынан көбін алды.",
      href: "/mugalim/analitika",
      tone: "bg-red-soft text-red-ink",
    },
    ...(waiting.n
      ? [{ icon: ClipboardCheck, title: `${waiting.n} жұмыс сіздің тексеруіңізді күтеді`, text: "ЖИ бұл жұмыстарды тексермеді (жеке дерек не ЖИ қолжетімсіз болды). Балды өзіңіз қойыңыз.", href: "/mugalim/natizheler", tone: "bg-violet-soft text-violet" }]
      : []),
    ...(idle.length
      ? [{ icon: Moon, title: `${idle.length} оқушы бір апта кірмеді`, text: `${idle.map((i) => i.full_name).join(", ")}. Хабарландыру жазып, еске салыңыз.`, href: "/mugalim/synyptar", tone: "bg-soft text-muted" }]
      : []),
  ];
  return (
    <section className="card" aria-labelledby="brief">
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <span className="grid size-11 place-items-center rounded-2xl bg-gold text-on-gold tile" aria-hidden="true">
          <Sunrise className="size-6" />
        </span>
        <div>
          <h2 id="brief" className="text-xl font-bold">Таңғы 5 минут</h2>
          <p className="text-sm text-muted">Кешеден бері не өзгерді және бүгін неге назар аудару керек</p>
        </div>
      </div>
      <ul className="rise grid gap-3 lg:grid-cols-3">
        {items.map((it) => (
          <li key={it.title}>
            <Link href={it.href} className="flex h-full flex-col gap-2 rounded-2xl bg-soft p-4 hover:bg-accent-soft">
              <span className={`grid size-9 place-items-center rounded-xl ${it.tone}`} aria-hidden="true">
                <it.icon className="size-5" />
              </span>
              <span className="font-bold">{it.title}</span>
              <span className="text-sm text-muted">{it.text}</span>
            </Link>
          </li>
        ))}
      </ul>
      {topStruggle && (
        <Link href="/mugalim/analitika" className="mt-4 flex items-center gap-3 rounded-2xl bg-violet-soft p-4 font-bold hover:bg-accent-soft">
          <span className="flex-1">
            <span className="block text-xs text-muted">Бүгінгі сабақты осыдан бастаңыз · {topStruggle.tool}</span>
            {topStruggle.text}
          </span>
          <ArrowRight className="size-5 shrink-0" aria-hidden="true" />
        </Link>
      )}
    </section>
  );
}
