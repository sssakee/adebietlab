import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { sql } from "@/lib/db";
import { STUDENT_LIMIT } from "@/lib/ai-quota";

export const metadata = { title: "ЖИ сапасы" };

const env = (n: string) => process.env[n]?.trim() || null;

export default async function AiQuality() {
  const u = await requireRole("teacher");
  const [days, health, [grade], [top]] = await Promise.all([
    // My classes' students and me, per day, last two weeks.
    sql<{ day: string; requests: number; tokens: number; users: number }[]>`
      select to_char(day, 'DD.MM') as day, sum(requests)::int as requests, sum(input_tokens + output_tokens)::int as tokens, count(*)::int as users
      from ai_usage where day > current_date - 14 and (user_id = ${u.id} or user_id in (
        select m.student_id from class_members m join classes c on c.id = m.class_id where c.teacher_id = ${u.id}))
      group by day order by day desc`,
    sql<{ model: string; ok: number; failed: number; fallback: number; avg_s: number | null; last_error: string | null }[]>`
      select model, sum(ok)::int as ok, sum(failed)::int as failed, sum(fallback)::int as fallback,
        round(sum(ms)::numeric / nullif(sum(ok), 0) / 1000, 1)::float as avg_s, (array_agg(last_error order by day desc) filter (where last_error is not null))[1] as last_error
      from ai_health where day > current_date - 7 group by model order by sum(ok) + sum(failed) desc`,
    // How often I disagreed with the AI's grading: the honest measure of its quality in my classes.
    sql<{ ai: number; changed: number; failed: number }[]>`
      select count(*) filter (where s.ai_suggestions <> '{}'::jsonb)::int as ai,
        count(*) filter (where s.ai_suggestions <> '{}'::jsonb and not s.ai_graded and s.reviewed_at is not null)::int as changed,
        count(*) filter (where s.ai_suggestions = '{}'::jsonb and s.status <> 'graded' and exists (select 1 from tasks t where t.set_id = a.set_id and t.type = 'open'))::int as failed
      from submissions s join assignments a on a.id = s.assignment_id join classes c on c.id = a.class_id where c.teacher_id = ${u.id}`,
    sql<{ near: number }[]>`
      select count(*)::int as near from ai_usage where day = current_date and requests >= ${Math.round(STUDENT_LIMIT * 0.8)} and user_id in (
        select m.student_id from class_members m join classes c on c.id = m.class_id where c.teacher_id = ${u.id})`,
  ]);
  const max = Math.max(1, ...days.map((d) => d.requests));
  const agree = grade.ai ? Math.round((100 * (grade.ai - grade.changed)) / grade.ai) : null;
  const routes: [string, string | null][] = [
    ["Негізгі модель", env("AI_MODEL")],
    ["Чат моделі", env("AI_MODEL_LIGHT") ?? env("AI_MODEL")],
    ["Қосалқы провайдер", env("AI_FALLBACK_PROVIDER") && `${env("AI_FALLBACK_PROVIDER")} · ${env("AI_FALLBACK_MODEL") ?? "әдепкі модель"}`],
  ];

  return (
    <div className="flex flex-col gap-6">
      <header className="card flex items-center gap-4 py-4">
        <Link href="/mugalim/analitika" data-nav="back" className="grid size-12 place-items-center rounded-2xl bg-soft hover:bg-accent-soft" aria-label="Аналитикаға қайту">
          <ArrowLeft className="size-5" aria-hidden="true" />
        </Link>
        <div>
          <p className="text-xs font-bold text-muted">Аналитика</p>
          <h1 className="text-2xl font-bold">ЖИ сапасы</h1>
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="card" aria-labelledby="agree">
          <h2 id="agree" className="text-lg font-bold">ЖИ бағасымен келісім</h2>
          <p className="num mt-2 text-4xl font-bold">{agree === null ? "—" : `${agree}%`}</p>
          <p className="mt-1 text-sm text-muted">ЖИ тексерген жұмыс: {grade.ai}. Сіз өзгерткені: {grade.changed}. Келісім төмендесе, жинақтың критерийін нақтылаңыз.</p>
          {grade.failed > 0 && <p className="mt-2 rounded-2xl bg-gold-soft p-2 text-sm font-bold">ЖИ тексере алмаған жұмыс: {grade.failed}</p>}
        </section>
        <section className="card" aria-labelledby="limit">
          <h2 id="limit" className="text-lg font-bold">Бүгінгі шек</h2>
          <p className="num mt-2 text-4xl font-bold">{top.near}</p>
          <p className="mt-1 text-sm text-muted">Күндік {STUDENT_LIMIT} сұрақтың 80%-ын жұмсаған оқушы саны. Көп болса, ЖИ-ге тым сүйеніп кеткен болуы мүмкін.</p>
        </section>
        <section className="card" aria-labelledby="route">
          <h2 id="route" className="text-lg font-bold">Модельдер</h2>
          <dl className="mt-2 grid gap-1 text-sm">
            {routes.map(([k, v]) => (
              <div key={k} className="flex justify-between gap-3"><dt className="text-muted">{k}</dt><dd className="truncate font-bold">{v ?? "—"}</dd></div>
            ))}
          </dl>
        </section>
      </div>

      <section className="card" aria-labelledby="days">
        <h2 id="days" className="text-xl font-bold">Сұраулар: соңғы 14 күн</h2>
        <p className="mb-4 text-sm text-muted">Сыныптарыңыздың оқушылары мен өзіңіз. Токен — ЖИ оқыған және жазған мәтін көлемі.</p>
        {days.length ? (
          <ul className="flex flex-col gap-2">
            {days.map((d) => (
              <li key={d.day} className="grid grid-cols-[3.5rem_1fr_auto] items-center gap-3 text-sm">
                <span className="num font-bold">{d.day}</span>
                <span className="h-3 rounded-full bg-accent-soft" aria-hidden="true"><span className="block h-full rounded-full bg-primary" style={{ width: `${(100 * d.requests) / max}%` }} /></span>
                <span className="num text-muted">{d.requests} сұрау · {d.users} адам · {d.tokens.toLocaleString("ru-RU")} токен</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted">Соңғы екі аптада ЖИ-ге сұрау болмады.</p>
        )}
      </section>

      <section className="card overflow-x-auto" aria-labelledby="health">
        <h2 id="health" className="text-xl font-bold">Модельдердің жағдайы: соңғы 7 күн</h2>
        <p className="mb-4 text-sm text-muted">Бүкіл сайт бойынша. Қате көбейсе, қосалқы провайдер жауап береді.</p>
        {health.length ? (
          <table className="w-full min-w-[520px] text-left text-sm">
            <thead className="text-muted">
              <tr><th className="py-2">Модель</th><th className="text-right">Жауап берді</th><th className="text-right">Қате</th><th className="text-right">Қосалқыдан</th><th className="text-right">Орташа уақыт</th></tr>
            </thead>
            <tbody>
              {health.map((h) => (
                <tr key={h.model} className="border-t border-line">
                  <td className="py-2 font-bold">{h.model}{h.last_error && <span className="block max-w-sm truncate text-xs font-medium text-muted" title={h.last_error}>Соңғы қате: {h.last_error}</span>}</td>
                  <td className="num text-right">{h.ok}</td>
                  <td className={`num text-right ${h.failed ? "font-bold text-red-ink" : ""}`}>{h.failed}</td>
                  <td className="num text-right">{h.fallback}</td>
                  <td className="num text-right">{h.avg_s === null ? "—" : `${h.avg_s} с`}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="text-muted">Дерек әлі жоқ. Демо режимде (AI_MOCK) ЖИ шақырылмайды.</p>
        )}
      </section>
    </div>
  );
}
