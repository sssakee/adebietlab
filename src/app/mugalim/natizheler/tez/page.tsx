import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { sql } from "@/lib/db";
import { SwipeReview, type QuickWork } from "@/components/SwipeReview";

export const metadata = { title: "Жылдам тексеру" };

export default async function Quick({ searchParams }: PageProps<"/mugalim/natizheler/tez">) {
  const u = await requireRole("teacher");
  const a = String((await searchParams).a ?? "");
  if (!/^[0-9a-f-]{36}$/.test(a)) notFound();
  const [as] = await sql<{ id: string; class_id: string; title: string; set_id: string }[]>`
    select a.id, a.class_id, ts.title, a.set_id from assignments a join classes c on c.id = a.class_id join task_sets ts on ts.id = a.set_id
    where a.id = ${a} and c.teacher_id = ${u.id}`;
  if (!as) notFound();
  const tasks = await sql<{ id: string; prompt: string; points: number }[]>`select id, prompt, points from tasks where set_id = ${as.set_id} and type = 'open' order by position`;
  const subs = await sql<{ id: string; name: string; answers: Record<string, unknown>; teacher_scores: Record<string, number>; ai_suggestions: Record<string, { feedback: string }>; ai_graded: boolean; reviewed: boolean }[]>`
    select s.id, p.full_name as name, s.answers, s.teacher_scores, s.ai_suggestions, s.ai_graded, s.reviewed_at is not null as reviewed
    from submissions s join profiles p on p.id = s.student_id where s.assignment_id = ${a}
    order by (s.reviewed_at is not null), p.full_name`;
  const works: QuickWork[] = subs.map((s) => ({
    id: s.id,
    name: s.name,
    reviewed: s.reviewed,
    ai: s.ai_graded,
    items: tasks.map((t) => ({ id: t.id, prompt: t.prompt, max: t.points, answer: String(s.answers[t.id] ?? "—"), score: s.teacher_scores[t.id] ?? null, feedback: s.ai_suggestions[t.id]?.feedback ?? "" })),
  }));
  return (
    <div className="flex flex-col gap-5">
      <header className="card flex items-center gap-4 py-4">
        <Link href={`/mugalim/natizheler?c=${as.class_id}&a=${a}`} data-nav="back" className="grid size-12 shrink-0 place-items-center rounded-2xl bg-soft hover:bg-accent-soft" aria-label="Нәтижелерге қайту">
          <ArrowLeft className="size-5" aria-hidden="true" />
        </Link>
        <div className="min-w-0">
          <p className="text-xs font-bold text-muted">Жылдам тексеру</p>
          <h1 className="truncate text-2xl font-bold">{as.title}</h1>
        </div>
      </header>
      {works.length && tasks.length ? <SwipeReview works={works} /> : <p className="card text-muted">Тексеретін ашық жауап әзірге жоқ.</p>}
    </div>
  );
}
