import Link from "next/link";
import { Check, Lock } from "lucide-react";
import { sql } from "@/lib/db";
import { masteryPaths } from "@/lib/mastery";

/** «Шеберлік жолы»: three paths, each step opens after the one before it. */
export async function MasteryPath({ studentId }: { studentId: string }) {
  const [p] = await sql<{ olen: boolean; olen_right: boolean; memorized: boolean; map: boolean; map_full: boolean; letter: boolean; zheli: boolean; zheli_full: boolean; ending: boolean; poem: string | null; map_slug: string | null; zheli_slug: string | null }[]>`
    select
      exists (select 1 from lab_works where student_id = ${studentId} and kind = 'olen') as olen,
      exists (select 1 from lab_works where student_id = ${studentId} and kind = 'olen' and (result->>'meter_ok')::boolean and (result->>'rhyme_ok')::boolean) as olen_right,
      exists (select 1 from points_log where student_id = ${studentId} and reason like 'zhattau:%') as memorized,
      exists (select 1 from lab_works where student_id = ${studentId} and kind = 'char_map' and (result->>'found')::int > 0) as map,
      exists (select 1 from lab_works where student_id = ${studentId} and kind = 'char_map' and result->>'found' = result->>'total') as map_full,
      exists (select 1 from lab_works where student_id = ${studentId} and kind = 'hat') as letter,
      exists (select 1 from lab_works where student_id = ${studentId} and kind = 'zheli') as zheli,
      exists (select 1 from lab_works where student_id = ${studentId} and kind = 'zheli' and result->>'orderOk' = result->>'total' and result->>'elementsOk' = result->>'total') as zheli_full,
      exists (select 1 from lab_works where student_id = ${studentId} and kind = 'soni') as ending,
      (select slug from works where lab ? 'poem' order by slug limit 1) as poem,
      (select slug from works where lab ? 'characters' order by slug limit 1) as map_slug,
      (select slug from works where lab ? 'timeline' order by slug limit 1) as zheli_slug`;
  const paths = masteryPaths(
    { olen: p.olen, olenRight: p.olen_right, memorized: p.memorized, map: p.map, mapFull: p.map_full, letter: p.letter, zheli: p.zheli, zheliFull: p.zheli_full, ending: p.ending },
    { poem: p.poem ?? "abai-qys", map: p.map_slug ?? "kozy-korpesh", zheli: p.zheli_slug ?? "kozy-korpesh" },
  );
  return (
    <section aria-labelledby="mastery">
      <h2 id="mastery" className="mb-1 text-2xl font-bold">Шеберлік жолы</h2>
      <p className="mb-4 text-sm text-muted">Әр саты алдыңғысын өткенде ашылады.</p>
      <div className="grid gap-4 lg:grid-cols-3">
        {paths.map((path) => (
          <div key={path.name} className="card">
            <h3 className="mb-3 text-lg font-bold">{path.name}</h3>
            <ol className="flex flex-col gap-2">
              {path.steps.map((s) => {
                const body = (
                  <>
                    <span className={`grid size-8 shrink-0 place-items-center rounded-full ${s.done ? "bg-green text-on-color" : s.open ? "border-2 border-primary text-primary" : "bg-soft text-muted"}`}>
                      {s.done ? <Check className="size-4" aria-label="Өтті" /> : !s.open && <Lock className="size-4" aria-label="Жабық" />}
                    </span>
                    <span className="min-w-0">
                      <span className="block font-bold">{s.title}</span>
                      <span className="block text-xs text-muted">{s.text}</span>
                    </span>
                  </>
                );
                return (
                  <li key={s.title}>
                    {s.open ? (
                      <Link href={s.href} data-nav="forward" className={`flex items-center gap-3 rounded-2xl p-2.5 hover:bg-accent-soft ${s.done ? "" : "bg-soft"}`}>{body}</Link>
                    ) : (
                      <span className="flex items-center gap-3 rounded-2xl p-2.5 opacity-60">{body}</span>
                    )}
                  </li>
                );
              })}
            </ol>
          </div>
        ))}
      </div>
    </section>
  );
}
