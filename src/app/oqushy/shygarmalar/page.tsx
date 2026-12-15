import Link from "next/link";
import { Search } from "lucide-react";
import { WorkCover } from "@/components/WorkCover";
import { requireRole } from "@/lib/auth";
import { sql } from "@/lib/db";
import { workProgress, type Work } from "@/lib/queries";
import { genreTone } from "@/lib/genre";
import { PageHead } from "@/components/PageHead";
import { QUOTES } from "@/lib/quotes";

export const metadata = { title: "Шығармалар" };

export default async function Library({ searchParams }: PageProps<"/oqushy/shygarmalar">) {
  const u = await requireRole("student");
  const sp = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
  const q = one(sp.q).trim();
  const grade = Number(one(sp.grade)) || null;
  const genre = one(sp.genre);

  const [works, genres, progress] = await Promise.all([
    sql<Work[]>`select * from works
      where (${q} = '' or title ilike ${"%" + q + "%"} or author ilike ${"%" + q + "%"} or genre ilike ${"%" + q + "%"})
        and (${grade}::int is null or ${grade}::int = any(grades))
        and (${genre} = '' or genre = ${genre})
      order by author, title`,
    sql<{ genre: string }[]>`select distinct genre from works order by genre`,
    workProgress(u.id),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <PageHead title="Шығармалар" sub="5–11 сыныпта оқылатын шығармалар. Сен зерттеген сайын мұқабаның түсі қаныға түседі." quote={QUOTES.oqu} />
      <section className="card" aria-label="Іздеу және сүзгі">
        <form className="grid gap-3 md:grid-cols-[1fr_160px_220px_auto]" role="search">
          <div className="relative">
            <label htmlFor="lq" className="sr-only">Іздеу</label>
            <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted" aria-hidden="true" />
            <input id="lq" name="q" defaultValue={q} placeholder="Атауы, авторы, жанры…" className="field pl-11" />
          </div>
          <div>
            <label htmlFor="lg" className="sr-only">Сынып</label>
            <select id="lg" name="grade" defaultValue={grade ?? ""} className="field">
              <option value="">Барлық сынып</option>
              {[5, 6, 7, 8, 9, 10, 11].map((g) => (
                <option key={g} value={g}>{g}-сынып</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="lgn" className="sr-only">Жанр</label>
            <select id="lgn" name="genre" defaultValue={genre} className="field">
              <option value="">Барлық жанр</option>
              {genres.map((g) => (
                <option key={g.genre}>{g.genre}</option>
              ))}
            </select>
          </div>
          <button className="btn-primary">Сүзу</button>
        </form>
        <p className="mt-3 flex flex-wrap items-center gap-3 text-sm text-muted" role="status">
          Табылды: <b className="num text-ink">{works.length}</b>
          {(q || grade || genre) && (
            <Link href="/oqushy/shygarmalar" className="font-bold text-primary-dark underline-offset-4 hover:underline">Сүзгіні тазалау</Link>
          )}
        </p>
      </section>

      {works.length ? (
        <ul className="rise grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
          {works.map((w) => (
            <li key={w.id}>
              <Link href={`/oqushy/shygarmalar/${w.slug}`} data-nav="forward" className="card flex h-full flex-col gap-4 p-4">
                <WorkCover slug={w.slug} genre={w.genre} progress={progress.get(w.slug) ?? 0} className="h-32 w-full rounded-2xl" />
                <span className="min-w-0 px-1">
                  <span className="block w-fit text-lg font-bold">«{w.title}»</span>
                  <span className="block text-sm font-medium text-muted">
                    {w.author}
                    {w.author_years && ` (${w.author_years})`}
                  </span>
                  <span className="mt-2 flex flex-wrap gap-1.5">
                    <span className={`tag ${genreTone(w.genre).soft} ${genreTone(w.genre).ink}`}>{w.genre}</span>
                    {w.grades.length > 0 && <span className="tag bg-soft text-muted">{w.grades.join(", ")}-сынып</span>}
                    {Object.keys(w.lab).length > 0 && <span className="tag bg-green-soft text-green-ink">Зертхана бар</span>}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="card text-center text-muted">Ештеңе табылмады. Басқа сөзбен іздеп көр.</p>
      )}
    </div>
  );
}
