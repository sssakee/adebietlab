import { TrendingDown, TrendingUp } from "lucide-react";
import { sql } from "@/lib/db";

const week = (n: number) => sql`(date_trunc('week', now() at time zone 'Asia/Almaty') - ${`${n} weeks`}::interval) at time zone 'Asia/Almaty'`;

/** «Жеке рекорд»: the student against their own last week and best week, not against the class. */
export async function PersonalRecord({ studentId }: { studentId: string }) {
  const [r] = await sql<{ now: number; last: number; best: number }[]>`
    select
      coalesce((select sum(points) from points_log where student_id = ${studentId} and at >= ${week(0)}), 0)::int as now,
      coalesce((select sum(points) from points_log where student_id = ${studentId} and at >= ${week(1)} and at < ${week(0)}), 0)::int as last,
      coalesce((select max(s) from (select sum(points) as s from points_log where student_id = ${studentId} and at < ${week(0)}
        group by date_trunc('week', at at time zone 'Asia/Almaty')) w), 0)::int as best`;
  const up = r.now >= r.last;
  const record = r.now > r.best && r.best > 0;
  return (
    <section className={`card ${record ? "bg-gold-soft" : ""}`} aria-labelledby="me-rec">
      <h2 id="me-rec" className="text-xl font-bold">Өзіңмен жарыс</h2>
      <p className="mb-4 text-sm text-muted">Басқамен емес, өткен аптадағы өзіңмен салыстыр.</p>
      <dl className="grid grid-cols-3 gap-3 text-center">
        {([["Осы апта", r.now], ["Өткен апта", r.last], ["Ең жақсы апта", r.best]] as const).map(([k, v]) => (
          <div key={k} className="rounded-2xl bg-soft p-3">
            <dt className="text-xs font-bold text-muted">{k}</dt>
            <dd className="num text-2xl font-bold">{v}</dd>
          </div>
        ))}
      </dl>
      <p className={`mt-3 flex items-center gap-2 text-sm font-bold ${up ? "text-green-ink" : "text-muted"}`}>
        {up ? <TrendingUp className="size-4" aria-hidden="true" /> : <TrendingDown className="size-4" aria-hidden="true" />}
        {record ? "Жаңа жеке рекорд! Бұл — ең жақсы аптаң." : up ? `Өткен аптадан озып келесің: +${r.now - r.last}` : `Өткен аптаға жету үшін тағы ${r.last - r.now} жұлдыз керек.`}
      </p>
    </section>
  );
}
