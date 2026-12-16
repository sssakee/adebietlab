import { SplitText } from "@/components/SplitText";
import Link from "next/link";
import { ArrowRight, Award, CalendarHeart, Flame, HelpCircle, Medal, Star } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { sql } from "@/lib/db";
import { levelFor } from "@/lib/grading";
import { discoveries, streak } from "@/lib/queries";
import { Mascot } from "@/components/Mascot";
import { SkillRosette } from "@/components/SkillRosette";
import { Yurt } from "@/components/Yurt";
import { Avatar } from "@/components/Avatar";
import { cleanLook, nextUnlock } from "@/lib/avatar";
import { groupSkills, scored } from "@/lib/skills";
import { Reflection } from "@/components/Reflection";
import { TaleStamps } from "@/components/TaleStamps";
import { GoalPicker } from "@/components/GoalPicker";
import { isGoal } from "@/lib/goals";
import type { Reflect } from "@/lib/ai/schemas";

export const metadata = { title: "Жетістіктер" };

export default async function Achievements() {
  const u = await requireRole("student");
  const [found, days, bySkill] = await Promise.all([
    discoveries(u.id),
    streak(u.id),
    sql<{ skill: string; pct: number; n: number }[]>`
      select skill, round(100.0 * sum(got) / nullif(sum(max), 0))::int as pct, count(*)::int as n
      from (${scored(sql`select ${u.id}::uuid`)}) x group by skill having sum(max) > 0`,
  ]);
  const [c] = await sql<{ olen: boolean; map: boolean; egerde: boolean; tasks: number }[]>`
    select
      exists (select 1 from lab_works where student_id = ${u.id} and kind = 'olen' and (result->>'rhyme_ok')::boolean) as olen,
      exists (select 1 from lab_works where student_id = ${u.id} and kind = 'char_map' and result->>'found' = result->>'total') as map,
      exists (select 1 from lab_works where student_id = ${u.id} and kind = 'egerde') as egerde,
      (select count(*)::int from submissions where student_id = ${u.id}) as tasks`;
  // Hidden badges: their condition is shown only once earned, so there is something left to discover.
  const [h] = await sql<{ night: boolean; riddle: boolean; words: number; perfect: number; best_day: number; best_quiz: number }[]>`
    select
      exists (select 1 from lab_works where student_id = ${u.id}
        and (extract(hour from updated_at at time zone 'Asia/Almaty') >= 21 or extract(hour from updated_at at time zone 'Asia/Almaty') < 5)) as night,
      exists (select 1 from quiz_results where student_id = ${u.id} and quiz like 'zhumbaq:%' and best = total) as riddle,
      (select count(*)::int from words where student_id = ${u.id}) as words,
      (select count(*)::int from quiz_results where student_id = ${u.id} and quiz not like 'zhumbaq:%' and best = total) as perfect,
      coalesce((select max(s)::int from (select sum(points) as s from points_log where student_id = ${u.id}
        group by (at at time zone 'Asia/Almaty')::date) d), 0) as best_day,
      coalesce((select max(best)::int from quiz_results where student_id = ${u.id} and quiz not like 'zhumbaq:%'), 0) as best_quiz`;
  const lvl = levelFor(u.points);
  const [{ avatar, goal }] = await sql<{ avatar: unknown; goal: string | null }[]>`select avatar, goal from profiles where id = ${u.id}`;
  const [refl] = await sql<{ liked: string; hard: string; plan: string; tip: Reflect }[]>`
    select liked, hard, plan, tip from reflections where student_id = ${u.id} and week = date_trunc('week', now() at time zone 'Asia/Almaty')::date`;
  const skills = groupSkills(bySkill);
  const weak = skills.find((x) => x.n >= 2 && x.pct < 70)?.label ?? "";
  const next = nextUnlock(u.points);
  const badges = [
    { name: "Өлең зерттеушісі", text: "Өлеңнің өлшемі мен ұйқасын дұрыс анықтадың", got: c.olen },
    { name: "Картограф", text: "Кейіпкер картасындағы барлық байланысты таптың", got: c.map },
    { name: "Болжамшы", text: "«Егер...» тәжірибесінде болжам жасадың", got: c.egerde },
    { name: "Тапсырма шебері", text: "Мұғалімнің тапсырмасын орындадың", got: c.tasks > 0 },
  ];
  const hidden = [
    { name: "Түнгі оқырман", text: "Кешкі тоғыздан кейін зертханада жұмыс істедің", got: h.night },
    { name: "Бір көргеннен", text: "Құпия шығарманы бірінші болжаммен таптың", got: h.riddle },
    { name: "Сөзқұмар", text: "Жеке сөздігіңе 10 сөз жинадың", got: h.words >= 10 },
    { name: "Мінсіз бәйге", text: "Бәйгенің барлық сұрағына дұрыс жауап бердің", got: h.perfect > 0 },
    { name: "Бір апта", text: "Жеті күн қатарынан зертханаға келдің", got: days >= 7 },
  ];
  const records: [string, number][] = [
    ["Бір күндегі ең көп ашылым", h.best_day],
    ["Бәйгедегі ең жақсы нәтиже", h.best_quiz],
    ["Мінсіз бәйге", h.perfect],
    ["Сөздігіңдегі сөз", h.words],
  ];
  return (
    <div className="flex flex-col gap-6">
      <section className="relative overflow-hidden rounded-[32px] hero-bg p-8 text-white">
        <Mascot size={130} mood="support" className="float absolute bottom-0 right-6 hidden sm:block" />
        <p className="text-sm font-bold text-white/90">{u.class_name}</p>
        <h1 className="mt-1 text-4xl font-bold">
          <SplitText text={u.full_name} />
        </h1>
        <p className="mt-2 text-xl font-bold text-gold">{lvl.name} зерттеуші</p>
        <div className="mt-5 flex flex-wrap gap-3">
          <span className="flex items-center gap-2 rounded-full bg-white/15 px-4 py-2 font-bold"><Star className="size-5 fill-gold text-gold" aria-hidden="true" /> <span className="num">{u.points}</span> ашылым</span>
          <span className="flex items-center gap-2 rounded-full bg-white/15 px-4 py-2 font-bold"><Flame className="size-5 text-[#ff9b7f]" aria-hidden="true" /> <span className="num">{days}</span> күн қатарынан</span>
        </div>
      </section>
      <Link href="/oqushy/beyne" data-nav="forward" className="card flex items-center gap-4">
        <Avatar look={cleanLook(avatar, u.points)} size={72} label="" />
        <span className="flex-1">
          <span className="block text-lg font-bold">Менің бейнем</span>
          <span className="block text-sm text-muted">{next ? `Ұлттық киім мен бұйым ұпайға ашылады. Келесісі — ${next.name}: тағы ${next.need} ұпай.` : "Барлық киім ашылды: бейнеңді киіндір"}</span>
        </span>
        <ArrowRight className="size-5 shrink-0" aria-hidden="true" />
      </Link>
      <Link href="/oqushy/zhyl" data-nav="forward" className="card flex items-center gap-4 bg-gold-soft">
        <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-gold text-on-gold tile" aria-hidden="true">
          <CalendarHeart className="size-7" />
        </span>
        <span className="flex-1">
          <span className="block text-lg font-bold">Менің әдеби жылым</span>
          <span className="block text-sm text-muted">Жыл бойы не оқыдың, не таптың: бір беттік қорытынды, достарыңмен бөліс</span>
        </span>
        <ArrowRight className="size-5 shrink-0" aria-hidden="true" />
      </Link>
      <Link href="/oqushy/sertifikat" data-nav="forward" className="card flex items-center gap-4 border-2 border-gold">
        <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-primary text-on-color tile" aria-hidden="true">
          <Award className="size-7" />
        </span>
        <span className="flex-1">
          <span className="block text-lg font-bold">Менің сертификатым</span>
          <span className="block text-sm text-muted">Атың жазылған ою жиекті сертификат: басып шығар не PDF етіп сақта</span>
        </span>
        <ArrowRight className="size-5 shrink-0" aria-hidden="true" />
      </Link>
      <section className="card" aria-labelledby="map">
        <h2 id="map" className="text-xl font-bold">Сауат картасы</h2>
        <p className="mb-5 mt-1 text-sm text-muted">Алты дағдың — алты жапырақ. Дағды өскен сайын жапырақ үлкейіп, түсі қаныға түседі.</p>
        <SkillRosette scores={skills} />
      </section>
      <section className="card" aria-labelledby="yurt">
        <h2 id="yurt" className="text-xl font-bold">Менің киіз үйім</h2>
        <p className="mb-5 mt-1 text-sm text-muted">Әр дағды киіз үйдің бір бөлігін тұрғызады: кереге, есік, уық, туырлық, басқұр, шаңырақ.</p>
        <Yurt scores={skills} />
      </section>
      <Reflection saved={refl ?? null} weak={weak} />
      <TaleStamps studentId={u.id} />
      <GoalPicker goal={isGoal(goal) ? goal : null} />
      <section className="card" aria-labelledby="b">
        <h2 id="b" className="mb-4 text-xl font-bold">Белгілер</h2>
        <ul className="rise grid gap-3 sm:grid-cols-2">
          {badges.map((b) => (
            <li key={b.name} className={`flex items-center gap-4 rounded-2xl p-4 ${b.got ? "bg-gold-soft" : "bg-soft opacity-70"}`}>
              <Award className={`size-10 shrink-0 ${b.got ? "text-gold" : "text-muted"}`} aria-hidden="true" />
              <span>
                <span className="block font-bold">{b.name}{!b.got && " · әлі ашылмаған"}</span>
                <span className="block text-sm text-muted">{b.text}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>
      <section className="card" aria-labelledby="hid">
        <h2 id="hid" className="text-xl font-bold">Жасырын белгілер</h2>
        <p className="mb-4 mt-1 text-sm text-muted">Шарты құпия: ашылғанда ғана не үшін берілгенін көресің.</p>
        <ul className="rise grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {hidden.map((b) =>
            b.got ? (
              <li key={b.name} className="flex items-center gap-4 rounded-2xl bg-violet-soft p-4">
                <Medal className="size-10 shrink-0 text-violet" aria-hidden="true" />
                <span>
                  <span className="block font-bold">{b.name}</span>
                  <span className="block text-sm text-muted">{b.text}</span>
                </span>
              </li>
            ) : (
              <li key={b.name} className="flex items-center gap-4 rounded-2xl border-2 border-dashed border-line p-4 text-muted">
                <HelpCircle className="size-10 shrink-0" aria-hidden="true" />
                <span className="font-bold">Жасырын белгі</span>
              </li>
            ),
          )}
        </ul>
      </section>
      <section className="card" aria-labelledby="rec">
        <h2 id="rec" className="mb-4 text-xl font-bold">Жеке рекордтарым</h2>
        <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {records.map(([label, n]) => (
            <li key={label} className="rounded-2xl bg-soft p-4">
              <span className="num block text-3xl font-bold text-primary-dark">{n}</span>
              <span className="block text-sm text-muted">{label}</span>
            </li>
          ))}
        </ul>
      </section>
      <section className="card" aria-labelledby="d">
        <h2 id="d" className="mb-4 text-xl font-bold">Менің ашылымдарым</h2>
        {found.length ? (
          <ul className="flex flex-col gap-3">
            {found.map((d, i) => (
              <li key={i} className="rounded-2xl bg-soft p-4">
                <p className="font-bold">{d.title}</p>
                <p className="text-sm text-muted">{d.tool} · {d.at}</p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted">Алғашқы ашылымың алда!</p>
        )}
      </section>
    </div>
  );
}
