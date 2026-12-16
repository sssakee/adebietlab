import Link from "next/link";
import { Check, Crown, Gift, Megaphone, Shield, Target } from "lucide-react";
import { sql } from "@/lib/db";
import { CLANS } from "@/lib/clans";
import { rewardBalance } from "@/lib/queries";
import { ClaimButton } from "./PlayTools";
import { GOALS, type Goal } from "@/lib/goals";

const WEEK = sql`date_trunc('week', now() at time zone 'Asia/Almaty') at time zone 'Asia/Almaty'`;

/** Teacher's announcements from the last week and the class goal for this month. */
export async function ClassBoard({ classId }: { classId: string | null }) {
  if (!classId) return null;
  const [notes, [goal]] = await Promise.all([
    sql<{ id: string; text: string; at: string }[]>`
      select id, text, to_char(created_at at time zone 'Asia/Almaty', 'DD.MM') as at from class_notes
      where class_id = ${classId} and created_at > now() - interval '7 days' order by created_at desc limit 3`,
    sql<{ goal: number | null; got: number }[]>`
      select c.goal, coalesce((select sum(l.points)::int from points_log l join class_members m on m.student_id = l.student_id
        where m.class_id = c.id and l.at >= date_trunc('month', now() at time zone 'Asia/Almaty') at time zone 'Asia/Almaty'), 0) as got
      from classes c where c.id = ${classId}`,
  ]);
  if (!notes.length && !goal?.goal) return null;
  const pct = goal?.goal ? Math.min(100, Math.round((100 * goal.got) / goal.goal)) : 0;
  return (
    <>
      {notes.map((n) => (
        <section key={n.id} className="card flex gap-3 bg-accent-soft" aria-label="Мұғалімнің хабарландыруы">
          <Megaphone className="size-6 shrink-0 text-primary" aria-hidden="true" />
          <p className="text-sm font-medium">
            {n.text} <span className="text-muted">· {n.at}</span>
          </p>
        </section>
      ))}
      {goal?.goal ? (
        <section className="card" aria-labelledby="goal">
          <h2 id="goal" className="flex items-center gap-2 text-lg font-bold">
            <Target className="size-5 text-gold-2" aria-hidden="true" /> Сыныптың айлық мақсаты
          </h2>
          <p className="mt-1 text-sm text-muted">Бүкіл сыныптың осы айдағы ашылымы: {goal.got} / {goal.goal}</p>
          <div className="mt-3 h-4 overflow-hidden rounded-full bg-gold-soft" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Мақсатқа жету">
            <div className="h-full rounded-full bg-gold" style={{ width: `${pct}%` }} />
          </div>
          {pct >= 100 && <p className="mt-2 text-sm font-bold text-green-ink">Мақсат орындалды! Мұғалімнен сыйлық сұраңдар.</p>}
        </section>
      ) : null}
    </>
  );
}

/** Three small missions that renew every Monday. */
type Mission = { text: string; done: boolean; href: string; note?: string };

export async function WeekMissions({ studentId, goal }: { studentId: string; goal: Goal | null }) {
  const [m] = await sql<{ words: number; olen: boolean; quiz: boolean; baige: number; riddle: boolean; wrote: boolean }[]>`
    select (select count(*)::int from words where student_id = ${studentId} and added_at >= ${WEEK}) as words,
      exists (select 1 from lab_works where student_id = ${studentId} and kind = 'olen' and updated_at >= ${WEEK}) as olen,
      exists (select 1 from quiz_results where student_id = ${studentId} and updated_at >= ${WEEK}) as quiz,
      (select count(*)::int from quiz_results where student_id = ${studentId} and quiz not like 'zhumbaq:%' and updated_at >= ${WEEK}) as baige,
      exists (select 1 from quiz_results where student_id = ${studentId} and quiz like 'zhumbaq:%' and best > 0 and updated_at >= ${WEEK}) as riddle,
      exists (select 1 from lab_works where student_id = ${studentId} and kind in ('soni', 'hat', 'egerde') and updated_at >= ${WEEK}) as wrote`;
  // The third mission follows the student's «Неге оқимын?» answer.
  const third: Record<Goal, Mission> = {
    ubt: { text: "Бәйгеден 3 рет өт (ҰБТ жаттығуы)", done: m.baige >= 3, note: `${Math.min(m.baige, 3)} / 3`, href: "/oqushy/baige" },
    poet: { text: "Шығармашылық жұмыс жаз: хат, басқа соңы не «Егер...»", done: m.wrote, href: "/oqushy/shygarmashylyq" },
    fun: { text: "Құпия шығарманы шеш", done: m.riddle, href: "/oqushy/zhumbaq" },
  };
  const list: Mission[] = [
    { text: "Сөздікке 2 жаңа сөз қос", done: m.words >= 2, note: `${Math.min(m.words, 2)} / 2`, href: "/oqushy/sozdik" },
    { text: "Бір өлеңді өлшегішпен өлше", done: m.olen, href: "/oqushy/zertkhana/olen/abai-qys" },
    goal ? third[goal] : { text: "Бәйгеден не құпия шығармадан өт", done: m.quiz, href: "/oqushy/baige" },
  ];
  const all = list.every((x) => x.done);
  return (
    <section className={`card ${all ? "bg-green-soft" : ""}`} aria-labelledby="missions">
      <h2 id="missions" className="text-lg font-bold">Апталық миссиялар</h2>
      <p className="mb-3 text-sm text-muted">{all ? "Осы аптаның бәрі орындалды! Дүйсенбіде жаңасы." : "Дүйсенбі сайын жаңарады"}{goal && ` · Мақсатың: ${GOALS[goal].short}`}</p>
      <ul className="flex flex-col gap-2">
        {list.map((x) => (
          <li key={x.text}>
            <Link href={x.href} className="flex items-center gap-3 rounded-2xl bg-soft p-3 text-sm font-bold hover:bg-accent-soft">
              <span className={`grid size-7 shrink-0 place-items-center rounded-full ${x.done ? "bg-green text-on-color" : "border-2 border-line"}`}>
                {x.done && <Check className="size-4" aria-label="Орындалды" />}
              </span>
              <span className={`flex-1 ${x.done ? "text-muted line-through" : ""}`}>{x.text}</span>
              {x.note && !x.done && <span className="num text-muted">{x.note}</span>}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Сынып рулары: this week's treasury of each team, the student's own team marked. */
export async function ClanBoard({ classId, studentId }: { classId: string | null; studentId: string }) {
  if (!classId) return null;
  const rows = await sql<{ clan: number; pts: number; n: number; mine: boolean }[]>`
    select m.clan, coalesce(sum(l.points), 0)::int as pts, count(distinct m.student_id)::int as n, bool_or(m.student_id = ${studentId}) as mine
    from class_members m left join points_log l on l.student_id = m.student_id and l.at >= ${WEEK}
    where m.class_id = ${classId} and m.clan is not null group by m.clan order by pts desc`;
  if (!rows.length) return null;
  const top = Math.max(1, ...rows.map((r) => r.pts));
  const mine = rows.find((r) => r.mine);
  return (
    <section className="card" aria-labelledby="clans">
      <h2 id="clans" className="flex items-center gap-2 text-lg font-bold"><Shield className="size-5 text-primary" aria-hidden="true" /> Сынып рулары</h2>
      <p className="mb-3 text-sm text-muted">{mine ? `Сен — «${CLANS[mine.clan].name}» руындасың. Әр ұпайың руыңның қазынасына қосылады.` : "Осы аптаның қазынасы"}</p>
      <ol className="flex flex-col gap-2">
        {rows.map((r, i) => (
          <li key={r.clan} className={`rounded-2xl p-2.5 ${r.mine ? CLANS[r.clan].soft : "bg-soft"}`}>
            <div className="flex items-center justify-between text-sm font-bold">
              <span className="flex items-center gap-1.5">{i === 0 && r.pts > 0 && <Crown className="size-4 text-gold-2" aria-label="Апта көшбасшысы" />}{CLANS[r.clan].name}</span>
              <span className="num">{r.pts}</span>
            </div>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-surface">
              <div className={`h-full rounded-full ${CLANS[r.clan].tone}`} style={{ width: `${(100 * r.pts) / top}%` }} />
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Сыйлық сөресі: the teacher's rewards, bought with points; spending does not lower the level. */
export async function RewardShelf({ classId, studentId }: { classId: string | null; studentId: string }) {
  if (!classId) return null;
  const [rewards, balance, asked] = await Promise.all([
    sql<{ id: string; title: string; cost: number }[]>`select id, title, cost from class_rewards where class_id = ${classId} order by cost`,
    rewardBalance(studentId),
    sql<{ title: string; status: string }[]>`select r.title, c.status from reward_claims c join class_rewards r on r.id = c.reward_id
      where c.student_id = ${studentId} order by c.at desc limit 3`,
  ]);
  if (!rewards.length) return null;
  return (
    <section className="card" aria-labelledby="shelf">
      <h2 id="shelf" className="flex items-center gap-2 text-lg font-bold"><Gift className="size-5 text-gold-2" aria-hidden="true" /> Сыйлық сөресі</h2>
      <p className="mb-3 text-sm text-muted">Жұмсауға болатын ұпай: <b className="num text-ink">{balance}</b>. Деңгейің төмендемейді.</p>
      <ul className="flex flex-col gap-2">
        {rewards.map((r) => (
          <li key={r.id} className="flex items-center justify-between gap-3 rounded-2xl bg-soft p-3">
            <span className="text-sm font-bold">{r.title}<span className="num block text-xs text-muted">{r.cost} ұпай</span></span>
            <ClaimButton id={r.id} can={balance >= r.cost} />
          </li>
        ))}
      </ul>
      {asked.length > 0 && (
        <p className="mt-3 text-xs text-muted">Соңғы сұрағандарың: {asked.map((a) => `${a.title} (${a.status === "given" ? "берілді" : "күтуде"})`).join(", ")}</p>
      )}
    </section>
  );
}
