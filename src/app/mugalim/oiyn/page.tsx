import { Check, Gift, MessageSquarePlus, Shield, Shuffle, Trash2, X } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { sql } from "@/lib/db";
import { pickClass } from "@/lib/teacher";
import { CLANS } from "@/lib/clans";
import { ClassPicker } from "../ClassPicker";
import { PageHead } from "@/components/PageHead";
import { Submit } from "@/components/Submit";
import { addReward, deleteReward, giveReward, makeClans, moderateQuestion } from "../actions";

export const metadata = { title: "Сынып ойыны" };

const WEEK = sql`date_trunc('week', now() at time zone 'Asia/Almaty') at time zone 'Asia/Almaty'`;

export default async function ClassGame({ searchParams }: PageProps<"/mugalim/oiyn">) {
  const u = await requireRole("teacher");
  const sp = await searchParams;
  const { list, cls } = await pickClass(u.id, sp.c);
  if (!cls) return <p className="card text-muted">Алдымен сынып ашыңыз.</p>;
  const [members, rewards, claims, questions] = await Promise.all([
    sql<{ id: string; full_name: string; clan: number | null; pts: number }[]>`
      select p.id, p.full_name, m.clan, coalesce((select sum(points) from points_log l where l.student_id = p.id and l.at >= ${WEEK}), 0)::int as pts
      from class_members m join profiles p on p.id = m.student_id where m.class_id = ${cls.id} order by p.full_name`,
    sql<{ id: string; title: string; cost: number }[]>`select id, title, cost from class_rewards where class_id = ${cls.id} order by cost`,
    sql<{ id: string; title: string; name: string; at: string }[]>`
      select c.id, r.title, p.full_name as name, to_char(c.at at time zone 'Asia/Almaty', 'DD.MM HH24:MI') as at
      from reward_claims c join class_rewards r on r.id = c.reward_id join profiles p on p.id = c.student_id
      where r.class_id = ${cls.id} and c.status = 'asked' order by c.at`,
    sql<{ id: string; q: string; options: string[]; answer: number; name: string }[]>`
      select q.id, q.q, q.options, q.answer, p.full_name as name from student_questions q join profiles p on p.id = q.author_id
      where q.class_id = ${cls.id} and q.status = 'pending' order by q.created_at`,
  ]);
  const dealt = members.some((m) => m.clan !== null);
  return (
    <div className="flex flex-col gap-6">
      <PageHead title="Сынып ойыны" sub="Рулар, сыйлық сөресі және оқушылар құрған сұрақтар." stats={[["Сыйлық сұрады", claims.length], ["Сұрақ күтуде", questions.length]]}>
        <ClassPicker list={list} current={cls.id} path="/mugalim/oiyn" />
      </PageHead>
      {sp.err && <p role="alert" className="rounded-2xl bg-red-soft p-3 font-bold text-red-ink">{String(sp.err)}</p>}
      {sp.ok && <p role="status" className="rounded-2xl bg-green-soft p-3 font-bold text-green-ink">✓ Сыйлық сөреге қойылды</p>}

      <section className="card" aria-labelledby="clans">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 id="clans" className="flex items-center gap-2 text-xl font-bold"><Shield className="size-5 text-primary" aria-hidden="true" /> Сынып рулары</h2>
            <p className="mt-1 text-sm text-muted">Сынып төрт руға тең бөлінеді. Әр оқушының апталық ұпайы руының қазынасына қосылады: бәсеке жеке емес, командалық.</p>
          </div>
          <form action={makeClans.bind(null, cls.id)}>
            <Submit className={dealt ? "btn-ghost" : "btn-primary"} disabled={members.length < 4}>
              <Shuffle className="size-4" aria-hidden="true" /> {dealt ? "Қайта бөлу" : "Руларға бөлу"}
            </Submit>
          </form>
        </div>
        {dealt ? (
          <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {CLANS.map((c, i) => {
              const ms = members.filter((m) => m.clan === i);
              return (
                <div key={c.name} className={`rounded-2xl p-4 ${c.soft}`}>
                  <p className="flex items-center justify-between font-bold">{c.name} <span className="num">{ms.reduce((n, m) => n + m.pts, 0)}</span></p>
                  <ul className="mt-2 text-sm">{ms.map((m) => <li key={m.id}>{m.full_name} <span className="num text-muted">· {m.pts}</span></li>)}</ul>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="mt-4 text-muted">{members.length < 4 ? "Руға бөлу үшін сыныпта кемінде 4 оқушы керек." : "Әлі бөлінбеген."}</p>
        )}
      </section>

      <section className="card" aria-labelledby="rw">
        <h2 id="rw" className="flex items-center gap-2 text-xl font-bold"><Gift className="size-5 text-gold-2" aria-hidden="true" /> Сыйлық сөресі</h2>
        <p className="mt-1 text-sm text-muted">Өз сыйлығыңызды қойыңыз («+1 балл», «тақырыпты өзі таңдау», «үй жұмысынан босату»). Оқушы ұпайына алады, деңгейі төмендемейді.</p>
        <form action={addReward.bind(null, cls.id)} className="mt-4 flex flex-wrap items-end gap-3">
          <div className="min-w-0 flex-1">
            <label htmlFor="rt" className="label">Сыйлық</label>
            <input id="rt" name="title" maxLength={80} required className="field" placeholder="Эссе тақырыбын өзі таңдау" />
          </div>
          <div>
            <label htmlFor="rc" className="label">Құны, ұпай</label>
            <input id="rc" name="cost" type="number" min={1} max={5000} required defaultValue={50} className="field num w-28" />
          </div>
          <Submit className="btn-gold h-12 px-5">Қою</Submit>
        </form>
        {rewards.length > 0 && (
          <ul className="mt-4 flex flex-wrap gap-2">
            {rewards.map((r) => (
              <li key={r.id} className="flex items-center gap-2 rounded-2xl bg-soft py-1.5 pl-4 pr-1.5 text-sm font-bold">
                {r.title} <span className="num text-muted">· {r.cost}</span>
                <form action={deleteReward.bind(null, r.id)}>
                  <Submit className="grid size-9 place-items-center rounded-full text-muted hover:bg-red-soft hover:text-red-ink" aria-label={`«${r.title}» сыйлығын алып тастау`}><Trash2 className="size-4" aria-hidden="true" /></Submit>
                </form>
              </li>
            ))}
          </ul>
        )}
        {claims.length > 0 && (
          <>
            <h3 className="mt-5 font-bold">Беру керек</h3>
            <ul className="mt-2 flex flex-col gap-2">
              {claims.map((c) => (
                <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-gold-soft p-3 text-sm">
                  <span><b>{c.name}</b> · {c.title} <span className="text-muted">· {c.at}</span></span>
                  <form action={giveReward.bind(null, c.id)}><Submit className="btn-ghost min-h-10 px-4 text-sm"><Check className="size-4" aria-hidden="true" /> Берілді</Submit></form>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      <section className="card" aria-labelledby="sq">
        <h2 id="sq" className="flex items-center gap-2 text-xl font-bold"><MessageSquarePlus className="size-5 text-violet" aria-hidden="true" /> Оқушылар құрған сұрақтар</h2>
        <p className="mt-1 text-sm text-muted">Бекітілген сұрақты сынып «Бәйге» бетінде ойнайды, авторына +5 ұпай.</p>
        {questions.length ? (
          <ul className="mt-4 grid gap-3 md:grid-cols-2">
            {questions.map((q) => (
              <li key={q.id} className="flex flex-col gap-2 rounded-2xl border-2 border-line p-4">
                <p className="text-xs font-bold text-muted">{q.name}</p>
                <p className="font-bold">{q.q}</p>
                <ol className="flex flex-col gap-1 text-sm">
                  {q.options.map((o, i) => <li key={i} className={i === q.answer ? "font-bold text-green-ink" : ""}>{i === q.answer ? "✓ " : "· "}{o}</li>)}
                </ol>
                <div className="mt-1 flex gap-2">
                  <form action={moderateQuestion.bind(null, q.id, true)}><Submit className="btn-primary min-h-10 px-4 text-sm"><Check className="size-4" aria-hidden="true" /> Бекіту</Submit></form>
                  <form action={moderateQuestion.bind(null, q.id, false)}><Submit className="btn-ghost min-h-10 px-4 text-sm"><X className="size-4" aria-hidden="true" /> Қабылдамау</Submit></form>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 text-muted">Жаңа сұрақ жоқ.</p>
        )}
      </section>
    </div>
  );
}
