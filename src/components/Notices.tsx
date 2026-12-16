import Link from "next/link";
import { Bell } from "lucide-react";
import { sql } from "@/lib/db";

/** «Хабар орталығы»: what waits for the teacher across all classes, in the sidebar. Plain counts, no AI. */
export async function Notices({ teacherId }: { teacherId: string }) {
  const [n] = await sql<{ review: number; due: number; missing: number; questions: number; claims: number }[]>`
    with mine as (select id from classes where teacher_id = ${teacherId})
    select
      (select count(*) from submissions s join assignments a on a.id = s.assignment_id where a.class_id in (select id from mine) and s.status = 'submitted' and not s.ai_graded)::int as review,
      (select count(*) from assignments a where a.class_id in (select id from mine) and a.due_at = current_date + 1)::int as due,
      (select count(*) from assignments a join class_members m on m.class_id = a.class_id
        where a.class_id in (select id from mine) and a.kind = 'tasks' and a.due_at = current_date + 1
          and not exists (select 1 from submissions s where s.assignment_id = a.id and s.student_id = m.student_id))::int as missing,
      (select count(*) from student_questions q where q.class_id in (select id from mine) and q.status = 'pending')::int as questions,
      (select count(*) from reward_claims r join class_rewards w on w.id = r.reward_id where w.class_id in (select id from mine) and r.status = 'asked')::int as claims`;
  const items = [
    n.review > 0 && { text: `Тексеруіңізді күтетін жұмыс: ${n.review}`, href: "/mugalim/natizheler" },
    n.due > 0 && { text: `Ертең мерзімі бітетін тапсырма: ${n.due}. Әлі тапсырмағаны: ${n.missing}`, href: "/mugalim/natizheler" },
    n.questions > 0 && { text: `Бекітуді күтетін оқушы сұрағы: ${n.questions}`, href: "/mugalim/oiyn" },
    n.claims > 0 && { text: `Сұралған сыйлық: ${n.claims}`, href: "/mugalim/oiyn" },
  ].filter(Boolean) as { text: string; href: string }[];
  return (
    <details className="group relative">
      <summary className="flex cursor-pointer list-none items-center gap-2 rounded-2xl bg-soft p-3 text-sm font-bold [&::-webkit-details-marker]:hidden">
        <span className="relative">
          <Bell className="size-5" aria-hidden="true" />
          {items.length > 0 && <span className="num absolute -right-1.5 -top-1.5 grid size-4 place-items-center rounded-full bg-red text-[10px] text-on-color">{items.length}</span>}
        </span>
        Хабарлар{items.length === 0 && <span className="font-medium text-muted"> · жаңасы жоқ</span>}
      </summary>
      {items.length > 0 && (
        <ul className="mt-2 flex flex-col gap-1.5">
          {items.map((i) => (
            <li key={i.text}><Link href={i.href} className="block rounded-xl bg-gold-soft p-2.5 text-xs font-bold hover:bg-accent-soft">{i.text}</Link></li>
          ))}
        </ul>
      )}
    </details>
  );
}
