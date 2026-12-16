import Link from "next/link";
import { BookOpen, CalendarHeart, Feather, Flame, KeyRound, Languages, ListChecks, Star } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { sql } from "@/lib/db";
import { levelFor } from "@/lib/grading";
import { genreTone } from "@/lib/genre";
import { Mascot } from "@/components/Mascot";
import { WorkCover } from "@/components/WorkCover";
import { ShareButton } from "@/components/ShareButton";
import { SplitText } from "@/components/SplitText";

export const metadata = { title: "Менің әдеби жылым" };

/** Longest run of consecutive days in a sorted list of YYYY-MM-DD. */
function longestRun(days: string[]) {
  let best = 0;
  let run = 0;
  let prev = 0;
  for (const d of days) {
    const t = Date.parse(d);
    run = t - prev === 864e5 ? run + 1 : 1;
    best = Math.max(best, run);
    prev = t;
  }
  return best;
}

export default async function MyYear() {
  const u = await requireRole("student");
  const [[s], days, [top], genres] = await Promise.all([
    sql<{ year: number; works: number; labs: number; quizzes: number; riddles: number; words: number; points: number; tasks: number }[]>`
      select extract(year from current_date)::int as year,
        (select count(distinct w) from (
          select work_id w from lab_works where student_id = ${u.id} and updated_at >= date_trunc('year', current_date)
          union select wk.id from quiz_results q join works wk on wk.slug = q.quiz where q.student_id = ${u.id} and q.updated_at >= date_trunc('year', current_date)
        ) x)::int as works,
        (select count(*) from lab_works where student_id = ${u.id} and updated_at >= date_trunc('year', current_date))::int as labs,
        (select count(*) from quiz_results where student_id = ${u.id} and quiz not like 'zhumbaq:%' and updated_at >= date_trunc('year', current_date))::int as quizzes,
        (select count(*) from quiz_results where student_id = ${u.id} and quiz like 'zhumbaq:%' and best > 0 and updated_at >= date_trunc('year', current_date))::int as riddles,
        (select count(*) from words where student_id = ${u.id} and added_at >= date_trunc('year', current_date))::int as words,
        (select coalesce(sum(points), 0) from points_log where student_id = ${u.id} and at >= date_trunc('year', current_date))::int as points,
        (select count(*) from submissions where student_id = ${u.id} and submitted_at >= date_trunc('year', current_date))::int as tasks`,
    sql<{ d: string }[]>`
      select distinct d::text from (
        select updated_at::date d from lab_works where student_id = ${u.id}
        union select submitted_at::date from submissions where student_id = ${u.id}
        union select updated_at::date from quiz_results where student_id = ${u.id}
        union select added_at::date from words where student_id = ${u.id}
      ) x where d >= date_trunc('year', current_date) order by 1`,
    sql<{ slug: string; title: string; author: string; genre: string; n: number }[]>`
      select w.slug, w.title, w.author, w.genre, count(*)::int as n
      from lab_works l join works w on w.id = l.work_id
      where l.student_id = ${u.id} and l.updated_at >= date_trunc('year', current_date)
      group by w.id order by n desc, max(l.updated_at) desc limit 1`,
    sql<{ genre: string; n: number }[]>`
      select w.genre, count(*)::int as n from lab_works l join works w on w.id = l.work_id
      where l.student_id = ${u.id} and l.updated_at >= date_trunc('year', current_date)
      group by w.genre order by n desc limit 3`,
  ]);
  const run = longestRun(days.map((d) => d.d));
  const lvl = levelFor(u.points);
  const cards = [
    { icon: BookOpen, n: s.works, label: "шығарманы зерттедің", tone: "bg-accent-soft text-primary-dark" },
    { icon: Feather, n: s.labs, label: "зертханалық жұмыс жасадың", tone: "bg-violet-soft text-violet" },
    { icon: Star, n: s.points, label: "жұлдыз жинадың", tone: "bg-gold-soft text-ink" },
    { icon: CalendarHeart, n: days.length, label: "күн әдебиетпен өтті", tone: "bg-green-soft text-green-ink" },
    { icon: Flame, n: run, label: "күн қатарынан — ең ұзақ тізбегің", tone: "bg-red-soft text-red-ink" },
    { icon: Languages, n: s.words, label: "жаңа сөз сөздігіңе қосылды", tone: "bg-soft text-ink" },
    { icon: KeyRound, n: s.riddles, label: "құпия шығарманы таптың", tone: "bg-violet-soft text-violet" },
    { icon: ListChecks, n: s.tasks, label: "мұғалім тапсырмасын орындадың", tone: "bg-accent-soft text-primary-dark" },
  ];
  const share = `Менің ${s.year} әдеби жылым · ӘдебиетLab\n${s.works} шығарма, ${s.labs} зертханалық жұмыс, ${s.points} жұлдыз, ${days.length} күн әдебиетпен.${top ? `\nЖылдың шығармасы: «${top.title}»` : ""}`;

  return (
    <div className="flex flex-col gap-6">
      <section className="relative overflow-hidden rounded-[32px] hero-bg p-8 text-white sm:p-10">
        <Mascot size={170} mood="celebrate" className="float absolute bottom-0 right-6 hidden sm:block" />
        <p className="text-sm font-bold text-white/85">{u.full_name} · {lvl.name} зерттеуші</p>
        <h1 className="mt-2 max-w-xl text-4xl font-bold sm:text-5xl">
          <SplitText text={`Менің ${s.year} әдеби жылым`} />
        </h1>
        <p className="mt-3 max-w-lg font-medium text-white/90">Бір жыл ішінде не оқыдың, не таптың, қай кейіпкермен көп сырластың — бәрі бір бетте.</p>
        <div className="mt-6">
          <ShareButton text={share} />
        </div>
      </section>

      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((c, i) => (
          <li key={c.label} className="deal card flex flex-col gap-3" style={{ "--i": i } as React.CSSProperties}>
            <span className={`grid size-12 place-items-center rounded-2xl ${c.tone}`} aria-hidden="true">
              <c.icon className="size-6" />
            </span>
            <span className="num text-5xl font-bold">{c.n}</span>
            <span className="font-medium text-muted">{c.label}</span>
          </li>
        ))}
      </ul>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card" aria-labelledby="top">
          <h2 id="top" className="mb-4 text-xl font-bold">Жылдың шығармасы</h2>
          {top ? (
            <Link href={`/oqushy/shygarmalar/${top.slug}`} data-nav="forward" className="block">
              <WorkCover slug={top.slug} genre={top.genre} className="h-40 rounded-2xl" />
              <p className="mt-4 text-2xl font-bold">«{top.title}»</p>
              <p className="text-sm text-muted">{top.author} · зертханада {top.n} рет оралдың</p>
            </Link>
          ) : (
            <p className="text-muted">Зертханада бір шығарманы зерттеп көр: ол осында шығады.</p>
          )}
        </section>
        <section className="card" aria-labelledby="genres">
          <h2 id="genres" className="mb-4 text-xl font-bold">Сүйікті жанрларың</h2>
          {genres.length ? (
            <ol className="flex flex-col gap-3">
              {genres.map((g, i) => {
                const t = genreTone(g.genre);
                return (
                  <li key={g.genre} className="flex items-center gap-3">
                    <span className="num w-6 text-lg font-bold text-muted">{i + 1}</span>
                    <span className="flex-1">
                      <span className="flex justify-between text-sm font-bold">
                        {g.genre}
                        <span className="num">{g.n}</span>
                      </span>
                      <span className={`mt-1 block h-3 rounded-full ${t.soft}`}>
                        <span className={`block h-full rounded-full ${t.solid}`} style={{ width: `${(100 * g.n) / genres[0].n}%` }} />
                      </span>
                    </span>
                  </li>
                );
              })}
            </ol>
          ) : (
            <p className="text-muted">Әлі жанр таңдалмады. Ертегіден бастап көр!</p>
          )}
          <p className="mt-5 text-sm text-muted">Бәйгедегі викторина: <b className="num text-ink">{s.quizzes}</b>.</p>
        </section>
      </div>
    </div>
  );
}
