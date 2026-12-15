import { requireRole } from "@/lib/auth";
import { sql } from "@/lib/db";
import { riddleWorks, today } from "@/lib/queries";
import { riddleFor } from "@/lib/riddle";
import { PageHead } from "@/components/PageHead";
import { Riddle } from "@/components/Riddle";

export const metadata = { title: "Құпия шығарма" };

export default async function RiddlePage() {
  const u = await requireRole("student");
  const [works, d] = await Promise.all([riddleWorks(), today()]);
  const r = riddleFor(works, d);
  const [done] = await sql<{ best: number }[]>`select best from quiz_results where student_id = ${u.id} and quiz = ${`zhumbaq:${d}`}`;
  const answer = done && r ? works.find((w) => w.slug === r.slug) : undefined;
  return (
    <div className="flex flex-col gap-6">
      <PageHead title="Құпия шығарма" sub="Күн сайын бір жұмбақ, бүкіл сайтқа ортақ. Бес кеңестің ішінде шығарманы тап: неғұрлым ерте тапсаң, соғұрлым көп жұлдыз." />
      {r ? (
        <Riddle
          day={d}
          clues={r.clues}
          options={works.map((w) => ({ slug: w.slug, label: `«${w.title}» — ${w.author}` })).sort((a, b) => a.label.localeCompare(b.label, "kk"))}
          solved={answer ? { score: done.best, slug: answer.slug, title: answer.title, author: answer.author } : undefined}
        />
      ) : (
        <p className="card text-muted">Кітапханада жұмбаққа жарайтын шығарма әлі жоқ.</p>
      )}
    </div>
  );
}
