import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { sql } from "@/lib/db";
import { pickClass } from "@/lib/teacher";
import { groupSkills, scored as scoredRows } from "@/lib/skills";
import { classIndicators, mark } from "@/lib/term";
import { ClassPicker } from "../ClassPicker";
import { PageHead } from "@/components/PageHead";
import { Bars } from "@/components/Bars";
import { PrintButton } from "@/components/PrintButton";
import { LettersTool } from "@/components/GradeTools";

export const metadata = { title: "Тоқсандық есеп" };

export default async function TermReport({ searchParams }: PageProps<"/mugalim/esep">) {
  const u = await requireRole("teacher");
  const { list, cls } = await pickClass(u.id, (await searchParams).c);
  if (!cls)
    return (
      <div className="card flex flex-col items-start gap-4">
        <h1 className="text-3xl font-bold">Тоқсандық есеп</h1>
        <p className="text-muted">Есеп сынып ашылып, оқушылар тапсырма орындағаннан кейін шығады.</p>
        <Link href="/mugalim/synyptar" className="btn-primary">Сынып ашу</Link>
      </div>
    );
  const scored = scoredRows(sql`select student_id from class_members where class_id = ${cls.id}`, cls.id);
  const [students, bySkill, hardest, [counts]] = await Promise.all([
    sql<{ full_name: string; pct: number | null; done: number }[]>`
      select p.full_name,
        (select round(100.0 * sum(got) / nullif(sum(max), 0))::int from (${scored}) x where x.student_id = p.id and x.task is not null) as pct,
        (select count(*)::int from submissions s join assignments a on a.id = s.assignment_id where a.class_id = ${cls.id} and s.student_id = p.id) as done
      from class_members m join profiles p on p.id = m.student_id where m.class_id = ${cls.id} order by p.full_name`,
    sql<{ skill: string; pct: number; n: number }[]>`
      select skill, round(100.0 * sum(got) / nullif(sum(max), 0))::int as pct, count(distinct student_id)::int as n
      from (${scored}) x group by skill having sum(max) > 0`,
    sql<{ prompt: string; pct: number }[]>`
      select left(t.prompt, 120) as prompt, round(100.0 * sum(got) / nullif(sum(max), 0))::int as pct
      from (${scored}) x join tasks t on t.id::text = x.task group by t.id, t.prompt having sum(got) < sum(max) order by pct limit 5`,
    sql<{ tasks: number }[]>`select count(*)::int as tasks from assignments where class_id = ${cls.id} and kind = 'tasks'`,
  ]);
  const graded = students.filter((s): s is typeof s & { pct: number } => s.pct !== null);
  const ind = classIndicators(graded.map((s) => s.pct));
  const avg = graded.length ? Math.round(graded.reduce((n, s) => n + s.pct, 0) / graded.length) : 0;
  const date = new Intl.DateTimeFormat("kk-KZ", { dateStyle: "long", timeZone: "Asia/Almaty" }).format(new Date());

  return (
    <div className="flex flex-col gap-6">
      <PageHead title="Тоқсандық есеп" sub={`${cls.name} сынып · қазақ әдебиеті · ${date}`} stats={[["Үлгерім, %", ind.progress], ["Сапа, %", ind.quality], ["Орташа, %", avg]]}>
        <div className="flex flex-wrap gap-2 print:hidden">
          <ClassPicker list={list} current={cls.id} path="/mugalim/esep" />
          <PrintButton />
        </div>
      </PageHead>
      <section className="card grid gap-4 sm:grid-cols-4" aria-label="Бағалар">
        {([5, 4, 3, 2] as const).map((m) => (
          <div key={m} className="rounded-2xl bg-soft p-4 text-center">
            <p className="num text-4xl font-bold">{ind.counts[m]}</p>
            <p className="text-sm text-muted">«{m}» бағасы</p>
          </div>
        ))}
        <p className="text-sm text-muted sm:col-span-4">
          Бағаланған оқушы: {graded.length} / {students.length} · берілген жинақ: {counts.tasks}. Баға критерийлік шкаламен: 85%-дан — «5», 65%-дан — «4», 40%-дан — «3».
        </p>
      </section>
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card" aria-labelledby="sk">
          <h2 id="sk" className="mb-4 text-xl font-bold">Дағдылар</h2>
          <Bars bars={groupSkills(bySkill)} empty="Әзірге дерек жоқ." />
        </section>
        <section className="card" aria-labelledby="hd">
          <h2 id="hd" className="mb-4 text-xl font-bold">Ең қиын тапсырмалар</h2>
          {hardest.length ? (
            <ol className="flex list-decimal flex-col gap-2 pl-5">
              {hardest.map((h) => <li key={h.prompt}>{h.prompt} <b className="num">· {h.pct}%</b></li>)}
            </ol>
          ) : <p className="text-muted">Әзірге дерек жоқ.</p>}
        </section>
      </div>
      <section className="card" aria-labelledby="st">
        <h2 id="st" className="mb-4 text-xl font-bold">Оқушылар</h2>
        <table className="w-full text-left">
          <thead className="text-sm text-muted">
            <tr><th className="py-2">Оқушы</th><th className="num text-right">Жұмыс</th><th className="num text-right">Нәтиже</th><th className="text-right">Баға</th></tr>
          </thead>
          <tbody>
            {students.map((s) => (
              <tr key={s.full_name} className="border-t border-line">
                <td className="py-2 font-bold">{s.full_name}</td>
                <td className="num text-right">{s.done}</td>
                <td className="num text-right">{s.pct === null ? "—" : `${s.pct}%`}</td>
                <td className="num text-right font-bold">{s.pct === null ? "—" : mark(s.pct)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <LettersTool classId={cls.id} />
    </div>
  );
}
