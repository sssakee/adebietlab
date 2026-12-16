"use client";
import { useState, useTransition } from "react";
import { BookHeart, Feather, Gavel, Highlighter, LoaderCircle, Search, Sparkles, TrendingUp } from "lucide-react";
import { bloomQuestion, checkDiary, errorHunt, figuresInText, findEvidence, poemWorkshop, type PoemReport } from "@/app/oqushy/studio/actions";
import type { Bloom, Diary, Evidence, Figures, Hunt } from "@/lib/ai/schemas";
import { BLOOM_LEVELS } from "@/lib/ai/prompts/studio";
import { playSfx, sfx } from "./Sfx";
import { StyleHints } from "./StyleHints";

type Work = { slug: string; title: string; author: string; long: boolean };
const TABS = [
  { id: "poem", label: "Ақын шеберханасы", icon: Feather },
  { id: "hunt", label: "ЖИ-дің қатесін тап", icon: Search },
  { id: "bloom", label: "Сұрақты өзің құр", icon: TrendingUp },
  { id: "proof", label: "Дәлел ізде", icon: Gavel },
  { id: "text", label: "Өз мәтініңді талда", icon: Highlighter },
  { id: "diary", label: "Кейіпкер күнделігі", icon: BookHeart },
] as const;

type Hero = { id: string; name: string; work: string };

/** AI tools that make the student do the thinking: the AI comments, checks or plants mistakes. */
export function Studio({ works, heroes }: { works: Work[]; heroes: Hero[] }) {
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("poem");
  return (
    <div className="flex flex-col gap-5">
      <div role="tablist" aria-label="Шеберхана құралдары" className="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} className={`chip gap-2 ${tab === t.id ? "border-primary-edge! bg-primary! text-on-color!" : ""}`} onClick={() => (setTab(t.id), sfx.tap())}>
            <t.icon className="size-5" aria-hidden="true" /> {t.label}
          </button>
        ))}
      </div>
      <div role="tabpanel" key={tab} className="rise">
        {tab === "poem" ? <PoemTool /> : tab === "hunt" ? <HuntTool works={works.filter((w) => w.long)} /> : tab === "bloom" ? <BloomTool works={works} /> : tab === "proof" ? <EvidenceTool works={works.filter((w) => w.long)} /> : tab === "text" ? <FiguresTool /> : <DiaryTool heroes={heroes} />}
      </div>
    </div>
  );
}

function Busy({ on }: { on: boolean }) {
  return on ? <LoaderCircle className="size-5 animate-spin" aria-hidden="true" /> : <Sparkles className="size-5" aria-hidden="true" />;
}

function WorkSelect({ works, value, onChange }: { works: Work[]; value: string; onChange: (v: string) => void }) {
  return (
    <div>
      <label htmlFor="wk" className="label">Шығарма</label>
      <select id="wk" className="field" value={value} onChange={(e) => onChange(e.target.value)}>
        {works.map((w) => <option key={w.slug} value={w.slug}>{w.title} · {w.author}</option>)}
      </select>
    </div>
  );
}

function PoemTool() {
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [r, setR] = useState<PoemReport | { error: string } | null>(null);
  const [pending, start] = useTransition();
  const report = r && "lines" in r ? r : null;
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <form
        className="card flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          start(async () => setR(await poemWorkshop(title, text)));
        }}
      >
        <p className="text-sm text-muted">Өз өлеңіңді жаз. Буын мен ұйқасты сайт ережемен санайды, бейнелілігіне ЖИ пікір айтады. Өлеңің сақталмайды.</p>
        <div>
          <label htmlFor="pt" className="label">Атауы</label>
          <input id="pt" className="field" maxLength={80} value={title} onChange={(e) => setTitle(e.target.value)} />
        </div>
        <div>
          <label htmlFor="px" className="label">Өлең</label>
          <textarea id="px" className="field font-medium leading-relaxed" rows={8} maxLength={1500} value={text} onChange={(e) => setText(e.target.value)} placeholder={"Әр жолды жаңа жолдан жаз"} />
        </div>
        <button className="btn-primary h-12 self-start px-6" disabled={pending}>
          <Busy on={pending} /> Шеберге көрсету
        </button>
      </form>
      <div aria-live="polite" className="flex flex-col gap-4">
        {r && "error" in r && !report && <p role="alert" className="card bg-red-soft font-bold text-red-ink">{r.error}</p>}
        {report && (
          <>
            <section className="card">
              <h2 className="mb-3 text-lg font-bold">Буын мен ұйқас · {report.meter} · {report.scheme}</h2>
              <ol className="flex flex-col gap-1.5">
                {report.lines.map((l, i) => (
                  <li key={i} className="flex items-center gap-3">
                    <span className="num grid size-8 shrink-0 place-items-center rounded-lg bg-accent-soft text-sm font-bold">{l.n}</span>
                    <span>{l.text}</span>
                  </li>
                ))}
              </ol>
            </section>
            {report.error && <p role="alert" className="card bg-red-soft font-bold text-red-ink">{report.error}</p>}
            {report.feedback && (
              <section className="card flex flex-col gap-3 bg-violet-faint">
                <p><b>Сәтті тұсы.</b> {report.feedback.praise}</p>
                <p><b>Бейнелілік.</b> {report.feedback.imagery}</p>
                <p><b>Келесі нұсқаға.</b> {report.feedback.advice}</p>
              </section>
            )}
          </>
        )}
      </div>
    </div>
  );
}

const VERDICT: Record<Evidence["verdict"], { label: string; tone: string }> = {
  supported: { label: "Сипаттама тұжырымыңды қолдайды", tone: "bg-green-soft text-green-ink" },
  partly: { label: "Ішінара дәлелденеді: тағы дерек керек", tone: "bg-gold-soft" },
  unsupported: { label: "Сипаттамада бұған дерек жоқ: тұжырымды қайта қара", tone: "bg-red-soft text-red-ink" },
};

/** «Дәлел ізде»: the student brings the claim; the AI points to lines in the summary and to counter-arguments. */
function EvidenceTool({ works }: { works: Work[] }) {
  const [slug, setSlug] = useState(works[0]?.slug ?? "");
  const [claim, setClaim] = useState("");
  const [r, setR] = useState<Evidence | null>(null);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <form
        className="card flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          start(async () => {
            setError("");
            const a = await findEvidence(slug, claim);
            if ("error" in a) return setError(a.error);
            setR(a.data);
            playSfx(a.data.verdict !== "unsupported");
          });
        }}
      >
        <WorkSelect works={works} value={slug} onChange={setSlug} />
        <div>
          <label htmlFor="claim" className="label">Менің тұжырымым</label>
          <textarea id="claim" className="field" rows={3} maxLength={400} value={claim} onChange={(e) => setClaim(e.target.value)} placeholder="Мысалы: Кейіпкердің басты қасіреті — жалғыздығы." />
        </div>
        <button className="btn-primary h-12 self-start px-6" disabled={pending}>
          <Busy on={pending} /> Дәлел ізде
        </button>
        <p className="text-sm text-muted">ЖИ тек кітапханадағы сипаттамадан дерек көрсетеді. Эссені сен жазасың: дәйексөзді кітаптың өзінен тап.</p>
        {error && <p role="alert" className="font-bold text-red-ink">{error}</p>}
      </form>
      {r && (
        <section className="card flex flex-col gap-3" aria-live="polite">
          <p className={`rounded-2xl p-3 font-bold ${VERDICT[r.verdict].tone}`}>{VERDICT[r.verdict].label}</p>
          {r.evidence.length > 0 && (
            <>
              <h2 className="text-lg font-bold">Дәлел</h2>
              <ul className="flex flex-col gap-2">
                {r.evidence.map((e, i) => (
                  <li key={i} className="rounded-2xl bg-soft px-4 py-3 text-sm">
                    <q className="font-bold">{e.quote}</q>
                    <span className="mt-1 block">{e.why}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
          {r.counter.length > 0 && (
            <>
              <h2 className="text-lg font-bold">Қарсы ой: жауап бер</h2>
              <ul className="flex flex-col gap-2">{r.counter.map((c, i) => <li key={i} className="rounded-2xl bg-violet-soft px-4 py-2 text-sm">{c}</li>)}</ul>
            </>
          )}
          <p className="rounded-2xl bg-gold-soft p-4"><b>Кітаптан ізде:</b> {r.next}</p>
        </section>
      )}
    </div>
  );
}

function HuntTool({ works }: { works: Work[] }) {
  const [slug, setSlug] = useState(works[0]?.slug ?? "");
  const [hunt, setHunt] = useState<Hunt | null>(null);
  const [error, setError] = useState("");
  const [marked, setMarked] = useState<number[]>([]);
  const [done, setDone] = useState(false);
  const [pending, start] = useTransition();
  const right = hunt ? marked.filter((i) => hunt.wrong.includes(i)).length : 0;
  return (
    <div className="flex flex-col gap-5">
      <div className="card grid items-end gap-4 sm:grid-cols-[1fr_auto]">
        <WorkSelect works={works} value={slug} onChange={setSlug} />
        <button
          type="button"
          className="btn-primary h-12 px-6"
          disabled={pending}
          onClick={() =>
            start(async () => {
              setError("");
              setMarked([]);
              setDone(false);
              const r = await errorHunt(slug);
              if ("error" in r) return setError(r.error);
              setHunt(r.data);
            })
          }
        >
          <Busy on={pending} /> ЖИ талдау жазсын
        </button>
        <p className="text-sm text-muted sm:col-span-2">ЖИ шығарма туралы қысқа талдау жазады, оның екі сөйлемінде әдейі қате бар. Кітапханадағы сипаттаманы оқып, қате сөйлемдерді тап.</p>
      </div>
      {error && <p role="alert" className="card bg-red-soft font-bold text-red-ink">{error}</p>}
      {hunt && (
        <section className="card flex flex-col gap-3" aria-label="ЖИ талдауы">
          {hunt.sentences.map((s, i) => {
            const on = marked.includes(i);
            const bad = hunt.wrong.includes(i);
            return (
              <button
                key={i}
                type="button"
                disabled={done}
                aria-pressed={on}
                onClick={() => setMarked(on ? marked.filter((x) => x !== i) : marked.length < 2 ? [...marked, i] : marked)}
                className={`rounded-2xl border-2 p-3 text-left font-medium ${done && bad ? "border-green bg-green-soft" : done && on ? "border-red bg-red-soft" : on ? "border-primary bg-accent-soft" : "border-line"}`}
              >
                {s}
                {done && bad && <span className="mt-1 block text-sm font-bold text-green-ink">Дұрысы: {hunt.fixes[hunt.wrong.indexOf(i)]}</span>}
              </button>
            );
          })}
          {!done ? (
            <button type="button" className="btn-gold h-12 self-start px-6" disabled={marked.length !== 2} onClick={() => (setDone(true), playSfx(marked.every((i) => hunt.wrong.includes(i))))}>
              Тексеру ({marked.length} / 2 таңдалды)
            </button>
          ) : (
            <p role="status" className="font-bold">{right === 2 ? "Екі қатені де таптың! Сыни оқырмансың." : right === 1 ? "Бір қатені таптың. Екіншісі жасыл түспен көрсетілді." : "Бұл жолы ЖИ сені алдады. Жасыл сөйлемдерді сипаттамамен салыстыр."}</p>
          )}
        </section>
      )}
    </div>
  );
}

function BloomTool({ works }: { works: Work[] }) {
  const [slug, setSlug] = useState(works[0]?.slug ?? "");
  const [q, setQ] = useState("");
  const [r, setR] = useState<Bloom | null>(null);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const level = r ? BLOOM_LEVELS.indexOf(r.level) : -1;
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <form
        className="card flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          start(async () => {
            setError("");
            const a = await bloomQuestion(slug, q);
            if ("error" in a) return setError(a.error);
            setR(a.data);
            sfx.ok();
          });
        }}
      >
        <WorkSelect works={works} value={slug} onChange={setSlug} />
        <div>
          <label htmlFor="bq" className="label">Сенің сұрағың</label>
          <textarea id="bq" className="field" rows={3} maxLength={300} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Мысалы: Қозы Көрпеш неге Баянды іздеп шықты?" />
        </div>
        <button className="btn-primary h-12 self-start px-6" disabled={pending}>
          <Busy on={pending} /> Деңгейін анықта
        </button>
        {error && <p role="alert" className="font-bold text-red-ink">{error}</p>}
      </form>
      {r && (
        <section className="card flex flex-col gap-4" aria-live="polite">
          <ol className="flex flex-col-reverse gap-1.5" aria-label="Блум баспалдағы">
            {BLOOM_LEVELS.map((l, i) => (
              <li key={l} className={`rounded-xl px-4 py-2 text-sm font-bold ${i === level ? "bg-primary text-on-color" : i === level + 1 ? "bg-gold-soft" : "bg-soft text-muted"}`} style={{ marginInline: `${(5 - i) * 6}px` }}>
                {i + 1}. {l}
                {i === level && " · сенің сұрағың"}
                {i === level + 1 && " · келесі саты"}
              </li>
            ))}
          </ol>
          <p>{r.why}</p>
          <p className="rounded-2xl bg-gold-soft p-4"><b>Бір саты жоғары:</b> {r.better}</p>
        </section>
      )}
    </div>
  );
}

const DEVICE_TONE: Record<string, string> = { теңеу: "bg-accent-soft", эпитет: "bg-gold-soft", кейіптеу: "bg-green-soft", метафора: "bg-violet-soft", әсірелеу: "bg-red-soft", шендестіру: "bg-violet-faint", қайталау: "bg-soft" };

/** The student's text with every found quote marked in the colour of its figure. */
function Marked({ text, items }: { text: string; items: Figures["items"] }) {
  const spans: { at: number; end: number; i: number }[] = [];
  items.forEach((it, i) => {
    const at = text.indexOf(it.quote);
    if (at >= 0 && !spans.some((s) => at < s.end && at + it.quote.length > s.at)) spans.push({ at, end: at + it.quote.length, i });
  });
  spans.sort((a, b) => a.at - b.at);
  const out: React.ReactNode[] = [];
  let pos = 0;
  for (const s of spans) {
    out.push(text.slice(pos, s.at));
    out.push(<mark key={s.at} className={`rounded px-0.5 text-ink ${DEVICE_TONE[items[s.i].device]}`}>{text.slice(s.at, s.end)}<sup className="ml-0.5 text-xs font-bold">{s.i + 1}</sup></mark>);
    pos = s.end;
  }
  out.push(text.slice(pos));
  return <p className="whitespace-pre-wrap leading-relaxed">{out}</p>;
}

function FiguresTool() {
  const [text, setText] = useState("");
  const [shown, setShown] = useState("");
  const [r, setR] = useState<Figures | null>(null);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <form
        className="card flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          start(async () => {
            setError("");
            const a = await figuresInText(text);
            if ("error" in a) return setError(a.error);
            setShown(text.trim());
            setR(a.data);
            sfx.ok();
          });
        }}
      >
        <p className="text-sm text-muted">Өз шығармаңды не эсседен үзінді қой. ЖИ ондағы теңеу, эпитет, кейіптеуді тауып, мәтініңнің өзінде белгілейді. Мәтінің сақталмайды.</p>
        <div>
          <label htmlFor="ft" className="label">Менің мәтінім</label>
          <textarea id="ft" className="field leading-relaxed" rows={9} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} placeholder="Мысалы: Таң атты. Дала жібек кілем сияқты құлпырып жатыр…" />
          <StyleHints target="ft" />
        </div>
        <button className="btn-primary h-12 self-start px-6" disabled={pending}>
          <Busy on={pending} /> Көркемдегіш құралдарды тап
        </button>
        {error && <p role="alert" className="font-bold text-red-ink">{error}</p>}
      </form>
      {r && (
        <section className="card flex flex-col gap-4" aria-live="polite">
          <Marked text={shown} items={r.items} />
          {r.items.length ? (
            <ol className="flex flex-col gap-2">
              {r.items.map((it, i) => (
                <li key={i} className={`rounded-2xl px-4 py-2 text-sm ${DEVICE_TONE[it.device]}`}>
                  <b>{i + 1}. {it.device}:</b> «{it.quote}». {it.why}
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-muted">Көркемдегіш құрал табылмады.</p>
          )}
          <p className="rounded-2xl bg-gold-soft p-4"><b>Кеңес:</b> {r.advice}</p>
        </section>
      )}
    </div>
  );
}

function DiaryTool({ heroes }: { heroes: Hero[] }) {
  const [hero, setHero] = useState(heroes[0]?.id ?? "");
  const [text, setText] = useState("");
  const [r, setR] = useState<Diary | null>(null);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const h = heroes.find((x) => x.id === hero);
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <form
        className="card flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          start(async () => {
            setError("");
            const a = await checkDiary(hero, text);
            if ("error" in a) return setError(a.error);
            setR(a.data);
            playSfx(!a.data.conflicts.length);
          });
        }}
      >
        <div>
          <label htmlFor="hero" className="label">Кейіпкер</label>
          <select id="hero" className="field" value={hero} onChange={(e) => setHero(e.target.value)}>
            {heroes.map((x) => <option key={x.id} value={x.id}>{x.name} · «{x.work}»</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="dt" className="label">{h ? `${h.name} күнделігі` : "Күнделік"}</label>
          <textarea id="dt" className="field leading-relaxed" rows={9} maxLength={2500} value={text} onChange={(e) => setText(e.target.value)} placeholder="Бүгін таңертең… (кейіпкердің атынан, «мен» деп жаз)" />
          <StyleHints target="dt" />
        </div>
        <button className="btn-primary h-12 self-start px-6" disabled={pending}>
          <Busy on={pending} /> Шығармамен салыстыр
        </button>
        {error && <p role="alert" className="font-bold text-red-ink">{error}</p>}
      </form>
      {r && (
        <section className="card flex flex-col gap-3" aria-live="polite">
          <h2 className="text-lg font-bold">Шығармаға сай</h2>
          <ul className="flex flex-col gap-2">{r.matches.map((m, i) => <li key={i} className="rounded-2xl bg-green-soft px-4 py-2 text-sm">{m}</li>)}</ul>
          {r.conflicts.length > 0 && (
            <>
              <h2 className="text-lg font-bold">Мазмұнға қайшы</h2>
              <ul className="flex flex-col gap-2">{r.conflicts.map((m, i) => <li key={i} className="rounded-2xl bg-red-soft px-4 py-2 text-sm">{m}</li>)}</ul>
            </>
          )}
          <p className="rounded-2xl bg-gold-soft p-4"><b>Кейіпкердің даусы:</b> {r.advice}</p>
        </section>
      )}
    </div>
  );
}
