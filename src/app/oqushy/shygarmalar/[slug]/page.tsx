import Link from "next/link";
import { WorkLevels } from "@/components/WorkLevels";
import { WorkAudio } from "@/components/WorkAudio";
import { ttsReady } from "@/lib/tts";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink, Info, MessagesSquare, PenLine } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { sql } from "@/lib/db";
import { getWork, workProgress, workSteps } from "@/lib/queries";
import { genreTone } from "@/lib/genre";
import { ToolLinks } from "@/components/ToolLinks";
import { SplitText } from "@/components/SplitText";
import { Glossed } from "@/components/Glossed";
import { glossParts } from "@/lib/glossary";
import { ABAI, SPEAKERS } from "@/lib/personas";
import { CHARACTERS } from "@/lib/characters";
import { WorkCover } from "@/components/WorkCover";
import { PoemPage } from "@/components/PoemPage";

export async function generateMetadata({ params }: PageProps<"/oqushy/shygarmalar/[slug]">) {
  const w = await getWork((await params).slug);
  return { title: w ? `«${w.title}»` : "Табылмады" };
}

export default async function WorkPage({ params }: PageProps<"/oqushy/shygarmalar/[slug]">) {
  const u = await requireRole("student");
  const w = await getWork((await params).slug);
  if (!w) notFound();
  const tone = genreTone(w.genre);
  const progress = (await workProgress(u.id)).get(w.slug) ?? 0;
  const steps = workSteps(w.lab);
  const glossed = [w.summary, w.text].some((t) => t && glossParts(t).some((p) => typeof p !== "string"));
  const talk = ABAI.works.includes(w.slug) ? ABAI : SPEAKERS.find((s) => s.works[0] === w.slug);
  // «Ұқсас шығармалар»: same author first, then same genre, then a shared grade. Rules, not the AI.
  const similar = await sql<{ slug: string; title: string; author: string; genre: string; why: string }[]>`
    select slug, title, author, genre,
      case when author = ${w.author} then 'Сол автордың' when genre = ${w.genre} then 'Жанры бір' else 'Сол сыныпта оқылады' end as why
    from works where slug <> ${w.slug} and (author = ${w.author} or genre = ${w.genre} or grades && ${w.grades}::int[])
    order by (author = ${w.author}) desc, (genre = ${w.genre}) desc, cardinality(array(select unnest(grades) intersect select unnest(${w.grades}::int[]))) desc, title
    limit 3`;
  const tools = (["olen", "char_map", "egerde", "zheli"] as const).filter((t) => ({ olen: w.lab.poem, char_map: w.lab.characters, egerde: w.lab.egerde, zheli: w.lab.timeline })[t]);

  return (
    <div className="flex flex-col gap-6">
      <header className="card relative flex items-center gap-4 overflow-hidden py-4">
        <span className={`absolute inset-y-0 left-0 w-2 ${tone.solid}`} aria-hidden="true" />
        <Link href="/oqushy/shygarmalar" data-nav="back" className="grid size-12 shrink-0 place-items-center rounded-2xl bg-soft hover:bg-accent-soft" aria-label="Кітапханаға қайту">
          <ArrowLeft className="size-5" aria-hidden="true" />
        </Link>
        <div>
          <p className="text-xs font-bold text-muted">
            <span className={`tag mr-1 ${tone.soft} ${tone.ink}`}>{w.genre}</span>
            {w.grades.length > 0 && `${w.grades.join(", ")}-сынып`}
          </p>
          <h1 className="text-2xl font-bold">
            <SplitText text={`«${w.title}»`} />
          </h1>
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="flex flex-col gap-6">
          <section className="card" aria-labelledby="about">
            <WorkCover slug={w.slug} genre={w.genre} progress={progress} className="-mx-1 -mt-1 mb-5 h-44 rounded-2xl sm:h-56" />
            <h2 id="about" className="mb-3 text-xl font-bold">Шығарма туралы</h2>
            <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-[140px_1fr]">
              <dt className="font-bold text-muted">Авторы</dt>
              <dd>{w.author}{w.author_years && ` (${w.author_years})`}</dd>
              <dt className="font-bold text-muted">Жанры</dt>
              <dd>{w.genre}</dd>
            </dl>
            {w.summary && (
              <p className="mt-4 leading-relaxed">
                <Glossed text={w.summary} />
              </p>
            )}
            {w.summary.length >= 80 && ttsReady() && <WorkAudio slug={w.slug} />}
            {w.summary.length >= 80 && <WorkLevels slug={w.slug} />}
            {glossed && (
              <p className="mt-3 text-sm text-muted">
                Астын нүктемен сызған сөзді бас: түсіндірмесі шығады, оны <Link href="/oqushy/sozdik" className="font-bold text-primary underline">сөздігіңе</Link> қосуға болады.
              </p>
            )}
          </section>

          <section className="card" aria-labelledby="text">
            <h2 id="text" className="mb-3 text-xl font-bold">Мәтін</h2>
            {w.text ? (
              <>
                {/өлең|толғау|поэма|жыр/i.test(w.genre) ? (
                  <PoemPage text={w.text} />
                ) : (
                  <p className="whitespace-pre-line text-lg leading-relaxed">
                    <Glossed text={w.text} />
                  </p>
                )}
                {w.text_source && <p className="mt-4 text-sm text-muted">Дереккөзі: {w.text_source}</p>}
              </>
            ) : (
              <p className="flex gap-2 rounded-2xl bg-soft p-4 text-muted">
                <Info className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
                {w.is_public_domain
                  ? "Мәтін бұл жерге көшірілмейді: оны сенімді кітапханадан оқисың, ал мұғалім сабаққа үзінді қоса алады."
                  : "Шығарма авторлық құқықпен қорғалған, сондықтан толық мәтін берілмейді. Мұғалім сабаққа үзінді жүктей алады."}
              </p>
            )}
            {w.read_url && (
              <a href={w.read_url} target="_blank" rel="noopener noreferrer" className="btn-ghost mt-4">
                Толық мәтін: {new URL(w.read_url).hostname} <ExternalLink className="size-4" aria-hidden="true" />
                <span className="sr-only">(жаңа бетте ашылады)</span>
              </a>
            )}
          </section>
        </div>

        <aside className="card h-fit" aria-labelledby="lab">
          <h2 id="lab" className="text-xl font-bold">Зертхана</h2>
          <p className="mb-4 mt-1 text-sm font-medium text-muted">
            Зерттелді: <span className="num font-bold text-ink">{Math.round(progress * steps)} / {steps}</span> (бәйгедегі викторинасы да есепте)
          </p>
          <div className={`mb-5 h-2.5 rounded-full ${tone.soft}`} role="progressbar" aria-label="Шығарманы зерттеу" aria-valuemin={0} aria-valuemax={steps} aria-valuenow={Math.round(progress * steps)}>
            <div className={`h-full rounded-full ${tone.solid}`} style={{ width: `${progress * 100}%` }} />
          </div>
          {tools.length ? (
            <ToolLinks slug={w.slug} tools={tools} />
          ) : (
            <p className="text-muted">Бұл шығармаға зертхана құралдары әлі дайындалмаған.</p>
          )}
          {talk && (
            <Link href={talk === ABAI ? "/oqushy/suhbat/abai" : `/oqushy/suhbat#${w.slug}`} data-nav="forward" className="mt-4 flex items-center gap-3 rounded-2xl bg-soft p-4 font-bold hover:bg-accent-soft">
              <MessagesSquare className="size-5 shrink-0 text-red" aria-hidden="true" />
              <span>
                Кейіпкермен сұхбат
                <span className="block text-sm font-medium text-muted">{talk === ABAI ? "Абайдың өзіне сұрақ қой" : `${talk.name} және басқалар`}</span>
              </span>
            </Link>
          )}
          {CHARACTERS[w.slug] && (
            <Link href={`/oqushy/shygarmashylyq/${w.slug}`} data-nav="forward" className="mt-3 flex items-center gap-3 rounded-2xl bg-soft p-4 font-bold hover:bg-accent-soft">
              <PenLine className="size-5 shrink-0 text-magenta" aria-hidden="true" />
              <span>
                Шығармашылық зертхана
                <span className="block text-sm font-medium text-muted">Соңын өзгерт не кейіпкерге хат жаз</span>
              </span>
            </Link>
          )}
          {similar.length > 0 && (
            <nav className="mt-5 border-t-2 border-line pt-4" aria-labelledby="similar">
              <h3 id="similar" className="mb-2 font-bold">Осыны ұнатсаң, оқып көр</h3>
              <ul className="flex flex-col gap-2">
                {similar.map((x) => (
                  <li key={x.slug}>
                    <Link href={`/oqushy/shygarmalar/${x.slug}`} data-nav="forward" className="flex items-center gap-3 rounded-2xl p-2 hover:bg-soft">
                      <WorkCover slug={x.slug} genre={x.genre} className="size-12 shrink-0 rounded-xl" />
                      <span className="min-w-0">
                        <span className="block truncate font-bold">«{x.title}»</span>
                        <span className="block text-xs text-muted">{x.why} · {x.author}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          )}
        </aside>
      </div>
    </div>
  );
}
