import { requireRole } from "@/lib/auth";
import { sql } from "@/lib/db";
import { levelFor } from "@/lib/grading";
import { Mascot } from "@/components/Mascot";
import { Muiz, Ornament } from "@/components/Ornament";
import { PrintButton } from "@/components/PrintButton";

export const metadata = { title: "Сертификат" };

export default async function Certificate() {
  const u = await requireRole("student");
  const [s] = await sql<{ works: number; labs: number; words: number }[]>`
    select (select count(distinct work_id)::int from lab_works where student_id = ${u.id}) as works,
      (select count(*)::int from lab_works where student_id = ${u.id}) as labs,
      (select count(*)::int from words where student_id = ${u.id}) as words`;
  const lvl = levelFor(u.points);
  const date = new Intl.DateTimeFormat("kk-KZ", { dateStyle: "long", timeZone: "Asia/Almaty" }).format(new Date());
  return (
    <div className="flex flex-col items-center gap-6">
      <article className="card relative w-full max-w-3xl overflow-hidden border-4 border-gold px-8 py-12 text-center sm:px-14" aria-label="Сертификат">
        <Ornament className="absolute inset-x-0 top-0" />
        <Ornament className="absolute inset-x-0 bottom-0 rotate-180" />
        <Muiz className="mx-auto h-10 w-20 text-gold" />
        <p className="mt-4 text-sm font-bold uppercase tracking-[0.3em] text-muted">ӘдебиетLab · қазақ әдебиеті зертханасы</p>
        <h1 className="mt-3 text-5xl font-bold text-primary-dark">Сертификат</h1>
        <p className="mt-6 text-lg text-muted">Бұл сертификат</p>
        <p className="mt-2 text-4xl font-bold">{u.full_name}</p>
        <p className="mt-1 text-muted">{u.class_name ? `${u.class_name} сынып оқушысына` : "оқушыға"}</p>
        <p className="mx-auto mt-6 max-w-xl text-lg">
          қазақ әдебиетін зерттеуге қосқан үлесі үшін беріледі. Ол <b>{lvl.name}</b> деңгейіне жетті.
        </p>
        <ul className="mx-auto mt-8 grid max-w-xl grid-cols-2 gap-3 sm:grid-cols-4">
          {([["Ашылым", u.points], ["Шығарма", s.works], ["Зертхана", s.labs], ["Сөз", s.words]] as const).map(([k, v]) => (
            <li key={k} className="rounded-2xl bg-gold-soft p-3">
              <span className="num block text-2xl font-bold">{v}</span>
              <span className="text-sm text-muted">{k}</span>
            </li>
          ))}
        </ul>
        <div className="mt-10 flex items-end justify-between gap-4 text-left text-sm text-muted">
          <span>{date}</span>
          <Mascot size={90} />
          <span className="text-right">Қырантай<br />зертхана жетекшісі</span>
        </div>
      </article>
      <PrintButton label="Басып шығару / PDF сақтау" />
    </div>
  );
}
