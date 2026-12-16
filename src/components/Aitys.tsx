"use client";
import { useEffect, useRef, useState } from "react";
import { Check, Mic2, RotateCcw, Shuffle, Timer, Trophy, X } from "lucide-react";
import { METERS, TOPICS, scoreStanza, type Meter, type StanzaScore } from "@/lib/aitys";
import { countSyllables } from "@/lib/poem";
import { ShareButton } from "./ShareButton";
import { sfx } from "./Sfx";

const ROUNDS = 2; // stanzas per akyn
const SECONDS = 150;
const SIDE = [
  { solid: "bg-red", soft: "bg-red-soft", ink: "text-red-ink", ring: "border-red" },
  { solid: "bg-violet", soft: "bg-violet-soft", ink: "text-violet", ring: "border-violet" },
];

type Turn = { who: 0 | 1; lines: string[]; score: StanzaScore };

/**
 * Айтыс on one screen: two akyns take turns, each writes a four-line stanza for their side of the topic.
 * Meter, the а-а-б-а rhyme and a word picked up from the rival are scored by poem.ts rules, live.
 */
export function Aitys() {
  const [names, setNames] = useState(["", ""]);
  const [topic, setTopic] = useState(0);
  const [meter, setMeter] = useState<Meter>("zhyr");
  const [started, setStarted] = useState(false);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [lines, setLines] = useState(["", "", "", ""]);
  const [left, setLeft] = useState(SECONDS);
  const first = useRef<HTMLInputElement>(null);

  const who = (turns.length % 2) as 0 | 1;
  const done = turns.length >= ROUNDS * 2;
  const name = (i: number) => names[i].trim() || (i ? "Екінші ақын" : "Бірінші ақын");
  const sides = TOPICS[topic];
  const rival = turns.at(-1)?.lines ?? [];
  const live = scoreStanza(lines, meter, rival);
  const totals = [0, 1].map((i) => turns.filter((t) => t.who === i).reduce((n, t) => n + t.score.total, 0));

  function finish() {
    const score = scoreStanza(lines, meter, rival);
    (score.total >= 8 ? sfx.ok : score.total >= 4 ? sfx.step : sfx.no)();
    const next = [...turns, { who, lines, score }];
    setTurns(next);
    setLines(["", "", "", ""]);
    setLeft(SECONDS);
    if (next.length >= ROUNDS * 2) setTimeout(() => sfx.level(), 500);
  }

  // The clock runs only while someone is writing; at zero the stanza goes in as it is.
  useEffect(() => {
    if (!started || done) return;
    const t = setTimeout(() => {
      if (left <= 1) return finish();
      if (left <= 6) sfx.tap(); // the last five seconds tick
      setLeft(left - 1);
    }, 1000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- finish reads the current stanza on purpose
  }, [started, done, left]);

  useEffect(() => {
    if (started && !done) first.current?.focus();
  }, [started, done, turns.length]);

  if (!started)
    return (
      <form
        className="card grid gap-5 lg:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault();
          sfx.step();
          setStarted(true);
        }}
      >
        <div className="grid gap-4">
          {[0, 1].map((i) => (
            <label key={i} className="grid gap-1.5">
              <span className="label">
                {i ? "Екінші" : "Бірінші"} ақын · жағы: <b className={SIDE[i].ink}>{sides[i]}</b>
              </span>
              <input
                className="field"
                value={names[i]}
                maxLength={30}
                placeholder="Аты"
                onChange={(e) => setNames(names.map((n, k) => (k === i ? e.target.value : n)))}
              />
            </label>
          ))}
          <fieldset className="grid gap-1.5">
            <legend className="label">Өлең өлшемі</legend>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(METERS) as Meter[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  aria-pressed={meter === m}
                  className="chip"
                  onClick={() => setMeter(m)}
                >
                  {METERS[m].name}: {METERS[m].hint}
                </button>
              ))}
            </div>
          </fieldset>
        </div>
        <div className="grid content-between gap-4 rounded-2xl bg-soft p-5">
          <div>
            <p className="label">Тақырып</p>
            <p className="mt-2 text-3xl font-bold">
              <span className="text-red-ink">{sides[0]}</span> <span className="text-muted">пен</span>{" "}
              <span className="text-violet">{sides[1]}</span>
            </p>
            <button
              type="button"
              className="chip mt-3 gap-1.5"
              onClick={() => {
                sfx.pick();
                setTopic((topic + 1 + Math.floor(Math.random() * (TOPICS.length - 1))) % TOPICS.length);
              }}
            >
              <Shuffle className="size-4" aria-hidden="true" /> Басқа тақырып
            </button>
          </div>
          <ul className="grid gap-1 text-sm text-muted">
            <li>Әр ақын кезегімен {ROUNDS} шумақ айтады, шумаққа {SECONDS} секунд.</li>
            <li>Өлшемге түскен әр жол: 2 ұпай.</li>
            <li>2 және 4-жол 1-жолмен ұйқасса: әрқайсысы 1 ұпай, толық а-а-б-а: тағы 2.</li>
            <li>Қарсыласыңның сөзін іліп әкетсең: 1 ұпай.</li>
          </ul>
          <button className="btn-primary h-12">
            <Mic2 className="size-5" aria-hidden="true" /> Айтысты бастау
          </button>
        </div>
      </form>
    );

  if (done) {
    const win = totals[0] === totals[1] ? -1 : totals[0] > totals[1] ? 0 : 1;
    return (
      <div className="grid gap-6">
        <section className="card rise text-center" aria-live="polite">
          <Trophy className="mx-auto size-12 text-gold" aria-hidden="true" />
          <h2 className="mt-2 text-3xl font-bold">{win < 0 ? "Тең түсті!" : `Жеңімпаз: ${name(win)}`}</h2>
          <p className="mt-1 text-muted">
            {name(0)}: {totals[0]} ұпай · {name(1)}: {totals[1]} ұпай
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <ShareButton
              text={`ӘдебиетLab айтысы: «${sides[0]} пен ${sides[1]}». ${name(0)} ${totals[0]} : ${totals[1]} ${name(1)}`}
            />
            <button
              type="button"
              className="btn-ghost h-12 px-6"
              onClick={() => {
                setTurns([]);
                setStarted(false);
              }}
            >
              <RotateCcw className="size-5" aria-hidden="true" /> Қайта айтысу
            </button>
          </div>
        </section>
        <Transcript turns={turns} name={name} />
      </div>
    );
  }

  const s = SIDE[who];
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
      <form
        className={`card border-2 ${s.ring}`}
        onSubmit={(e) => {
          e.preventDefault();
          finish();
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-2xl font-bold">
            <span className={s.ink}>{name(who)}</span> айтады · {sides[who]}
          </p>
          <span
            className={`chip gap-1.5 tabular-nums ${left <= 20 ? "bg-red text-on-color" : ""}`}
            role="timer"
            aria-label={`Қалған уақыт: ${left} секунд`}
          >
            <Timer className="size-4" aria-hidden="true" /> {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
          </span>
        </div>
        {rival.length > 0 && (
          <blockquote className={`mt-4 rounded-2xl p-4 text-sm ${SIDE[1 - who].soft}`}>
            <p className="label mb-1">{name(1 - who)} айтты:</p>
            {rival.map((l, i) => (
              <p key={i}>{l || "…"}</p>
            ))}
          </blockquote>
        )}
        <div className="mt-4 grid gap-3">
          {lines.map((l, i) => {
            const n = countSyllables(l);
            const sc = live.lines[i];
            return (
              <div key={i} className="flex items-center gap-2">
                <span className="w-5 text-right text-sm text-muted">{i + 1}</span>
                <input
                  ref={i ? undefined : first}
                  className="field flex-1"
                  value={l}
                  maxLength={80}
                  aria-label={`${i + 1}-жол`}
                  onChange={(e) => setLines(lines.map((x, k) => (k === i ? e.target.value : x)))}
                />
                <span
                  className={`chip w-14 justify-center tabular-nums ${l && sc.meter ? "bg-green text-on-color" : ""}`}
                  title="Буын саны"
                >
                  {n}
                </span>
                <span className="w-6" aria-label={sc.rhyme ? "ұйқасты" : undefined}>
                  {sc.rhyme === null ? null : sc.rhyme ? (
                    <Check className="size-5 text-green-ink" aria-hidden="true" />
                  ) : l ? (
                    <X className="size-5 text-muted" aria-hidden="true" />
                  ) : null}
                </span>
              </div>
            );
          })}
        </div>
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted" aria-live="polite">
            Осы шумақ: <b className="text-ink">{live.total} ұпай</b>
            {live.scheme && " · а-а-б-а ұйқасы"}
            {live.reply && ` · «${live.reply}» сөзін іліп алдың`}
          </p>
          <button className={`btn h-12 px-6 text-on-color ${s.solid}`}>Шумақты айту</button>
        </div>
      </form>
      <aside className="grid content-start gap-4">
        {[0, 1].map((i) => (
          <div key={i} className={`card flex items-center gap-3 ${who === i ? "" : "opacity-70"}`}>
            <span className={`grid size-12 place-items-center rounded-2xl text-xl font-bold num text-on-color ${SIDE[i].solid}`}>
              {totals[i]}
            </span>
            <div>
              <p className="font-semibold">{name(i)}</p>
              <p className="text-sm text-muted">{sides[i]}</p>
            </div>
          </div>
        ))}
        <p className="text-sm text-muted">
          Шумақ: {turns.length + 1} / {ROUNDS * 2} · {METERS[meter].name}, {METERS[meter].hint}
        </p>
        {turns.length > 1 && <Transcript turns={turns.slice(0, -1)} name={name} />}
      </aside>
    </div>
  );
}

function Transcript({ turns, name }: { turns: Turn[]; name: (i: number) => string }) {
  return (
    <section className="grid gap-3" aria-label="Айтыс мәтіні">
      {turns.map((t, i) => (
        <div key={i} className={`rounded-2xl p-4 ${SIDE[t.who].soft}`}>
          <p className={`label mb-1 ${SIDE[t.who].ink}`}>
            {name(t.who)} · {t.score.total} ұпай
          </p>
          {t.lines.map((l, k) => (
            <p key={k}>{l || "…"}</p>
          ))}
        </div>
      ))}
    </section>
  );
}
