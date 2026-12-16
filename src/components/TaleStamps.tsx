import Link from "next/link";
import { sql } from "@/lib/db";
import { workProgress } from "@/lib/queries";

/** «Ертегі мөрлері»: one stamp for each tale, legend and fable the student has explored; all of them make an «Ертекші». */
export async function TaleStamps({ studentId }: { studentId: string }) {
  const [tales, progress] = await Promise.all([
    sql<{ slug: string; title: string }[]>`select slug, title from works where genre in ('Ертегі', 'Аңыз', 'Мысал') order by title`,
    workProgress(studentId),
  ]);
  if (!tales.length) return null;
  const got = tales.filter((t) => (progress.get(t.slug) ?? 0) > 0).length;
  const all = got === tales.length;
  return (
    <section className={`card ${all ? "bg-gold-soft" : "bg-kiiz"}`} aria-labelledby="stamps">
      <h2 id="stamps" className="text-xl font-bold">Ертегі мөрлері{all && " · Ертекші!"}</h2>
      <p className="mb-4 text-sm text-muted">
        {all ? "Барлық ертегі, аңыз бен мысалдың мөрі сенде." : `Шығарманың бәйгесінен не зертхана құралынан өтсең, мөр басылады. Жиналғаны: ${got} / ${tales.length}`}
      </p>
      <ul className="grid grid-cols-3 gap-3 sm:grid-cols-6">
        {tales.map((t, i) => {
          const on = (progress.get(t.slug) ?? 0) > 0;
          return (
            <li key={t.slug}>
              <Link href={on ? `/oqushy/shygarmalar/${t.slug}` : `/oqushy/baige/${t.slug}`} data-nav="forward" className="group flex flex-col items-center gap-1.5 text-center" aria-label={`${t.title}: ${on ? "мөр басылды" : "әлі жоқ"}`}>
                <svg viewBox="0 0 64 64" className={`size-16 ${on ? "text-red" : "text-line"} ${on ? "" : "group-hover:text-muted"}`} style={on ? { rotate: `${(i % 3) * 6 - 6}deg` } : undefined} aria-hidden="true">
                  <circle cx="32" cy="32" r="29" fill="none" stroke="currentColor" strokeWidth="3" strokeDasharray={on ? undefined : "4 4"} />
                  <circle cx="32" cy="32" r="23" fill="none" stroke="currentColor" strokeWidth="1.5" />
                  {/* a ram's-horn curl, the same in every stamp */}
                  <path d="M20 38c0-8 6-13 12-13s12 5 12 13M26 38c0-4 3-7 6-7s6 3 6 7M32 25v-6" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
                  <text x="32" y="50" textAnchor="middle" fontSize="7" fontWeight="700" fill="currentColor">{t.title.slice(0, 10)}</text>
                </svg>
                <span className={`line-clamp-2 text-xs font-bold ${on ? "" : "text-muted"}`}>{t.title}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
