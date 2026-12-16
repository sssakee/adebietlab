"use client";
import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { ArrowRight, Check, KeyRound, LoaderCircle, Lock, Star, X } from "lucide-react";
import { ShareButton } from "./ShareButton";
import { guessRiddle } from "@/app/oqushy/zhumbaq/actions";
import { RIDDLE_TRIES, shareLine } from "@/lib/riddle";
import { playSfx, sfx } from "./Sfx";

type Option = { slug: string; label: string };
type Solved = { score: number; slug: string; title: string; author: string };

/** The day's riddle: one more clue after each wrong guess; the server checks every guess. */
export function Riddle({ day, clues, options, solved }: { day: string; clues: string[]; options: Option[]; solved?: Solved }) {
  const key = `al_riddle_${day}`;
  const [wrong, setWrong] = useState<string[]>([]);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [end, setEnd] = useState<Solved | undefined>(solved);
  const [pending, start] = useTransition();

  // Wrong guesses survive a reload of the same day.
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(key) ?? "[]");
      // eslint-disable-next-line react-hooks/set-state-in-effect -- reading the browser's own storage after hydration
      if (Array.isArray(saved)) setWrong(saved.filter((s) => typeof s === "string").slice(0, RIDDLE_TRIES));
    } catch {}
  }, [key]);

  const shown = end ? clues.length : Math.min(clues.length, wrong.length + 1);
  const tries = end ? (end.score ? RIDDLE_TRIES + 1 - end.score : RIDDLE_TRIES) : wrong.length;
  const label = (slug: string) => options.find((o) => o.slug === slug)?.label ?? slug;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const pick = options.find((o) => o.label === text.trim()) ?? options.find((o) => o.label.toLowerCase().includes(text.trim().toLowerCase()) && text.trim().length > 2);
    if (!pick) return setError("Тізімнен шығарманы таңда: атауын не авторын жаза баста.");
    if (wrong.includes(pick.slug)) return setError("Бұл шығарманы айтып қойдың. Басқасын байқап көр.");
    start(async () => {
      const r = await guessRiddle(day, pick.slug, wrong.length + 1);
      if ("error" in r) return setError(r.error);
      setText("");
      if (r.ok || r.done) {
        playSfx(r.ok);
        if (r.answer) setEnd({ score: r.ok ? RIDDLE_TRIES - wrong.length : 0, ...r.answer });
        if (!r.ok) setWrong([...wrong, pick.slug]);
        return;
      }
      sfx.no();
      const next = [...wrong, pick.slug];
      setWrong(next);
      localStorage.setItem(key, JSON.stringify(next));
    });
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
      <section className="card" aria-labelledby="clues">
        <div className="mb-5 flex items-center justify-between gap-3">
          <h2 id="clues" className="text-xl font-bold">Кеңестер</h2>
          <span className="num tag bg-accent-soft text-primary-dark">{shown} / {clues.length}</span>
        </div>
        <ol className="flex flex-col gap-3">
          {clues.map((c, i) =>
            i < shown ? (
              <li key={i} className="pop flex gap-3 rounded-2xl bg-soft p-4">
                <span className="num grid size-8 shrink-0 place-items-center rounded-full bg-primary font-bold text-on-color">{i + 1}</span>
                <span className="self-center font-medium">{c}</span>
              </li>
            ) : (
              <li key={i} className="flex items-center gap-3 rounded-2xl border-2 border-dashed border-line p-4 text-muted">
                <Lock className="size-5 shrink-0" aria-hidden="true" /> {i + 1}-кеңес қате жауаптан кейін ашылады
              </li>
            ),
          )}
        </ol>
      </section>

      <div className="flex flex-col gap-6">
        {end ? (
          <section className={`card pop ${end.score ? "bg-green-soft" : "bg-gold-soft"}`} aria-live="polite">
            <p className="flex items-center gap-2 text-sm font-bold text-muted">
              <KeyRound className="size-4" aria-hidden="true" /> Бүгінгі жауап
            </p>
            <p className="mt-2 text-2xl font-bold">«{end.title}»</p>
            <p className="text-sm font-medium text-muted">{end.author}</p>
            <p className="mt-4 flex items-center gap-2 font-bold">
              {end.score ? (
                <>
                  <Star className="size-5 fill-gold text-gold" aria-hidden="true" /> {tries}-әрекетте таптың: +{end.score} жұлдыз
                </>
              ) : (
                "Бұл жолы табылмады. Ертең жаңа жұмбақ!"
              )}
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <Link href={`/oqushy/shygarmalar/${end.slug}`} data-nav="forward" className="btn-primary">
                Шығарманы ашу <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
              <ShareButton text={shareLine(day, tries, !!end.score)} className="btn-ghost" />
            </div>
          </section>
        ) : (
          <form className="card" onSubmit={submit} aria-labelledby="guess">
            <h2 id="guess" className="text-xl font-bold">Жауабың</h2>
            <p className="mt-1 text-sm text-muted">Қалған әрекет: <b className="num text-ink">{RIDDLE_TRIES - wrong.length}</b></p>
            <label htmlFor="riddle-guess" className="sr-only">Шығарма</label>
            <input id="riddle-guess" list="riddle-works" value={text} onChange={(e) => setText(e.target.value)} placeholder="Атауы не авторы…" autoComplete="off" className="field mt-4" />
            <datalist id="riddle-works">
              {options.filter((o) => !wrong.includes(o.slug)).map((o) => (
                <option key={o.slug} value={o.label} />
              ))}
            </datalist>
            {error && <p role="alert" className="mt-2 text-sm font-bold text-red-ink">{error}</p>}
            <button className="btn-primary mt-4 w-full" disabled={pending || !text.trim()} aria-busy={pending || undefined}>
              {pending && <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />} Тексеру
            </button>
          </form>
        )}

        <section className="card" aria-labelledby="tries">
          <h2 id="tries" className="mb-3 text-lg font-bold">Әрекеттер</h2>
          <ol className="flex gap-2" aria-label={`${tries} / ${RIDDLE_TRIES}`}>
            {Array.from({ length: RIDDLE_TRIES }, (_, i) => {
              const win = !!end?.score && i === tries - 1;
              const miss = i < (win ? tries - 1 : tries);
              return (
                <li key={i} className={`grid size-11 place-items-center rounded-xl ${win ? "bg-green text-on-color" : miss ? "bg-red text-on-color" : "bg-soft"}`}>
                  {win ? <Check className="size-5" aria-hidden="true" /> : miss ? <X className="size-5" aria-hidden="true" /> : null}
                </li>
              );
            })}
          </ol>
          {wrong.length > 0 && (
            <ul className="mt-4 flex flex-col gap-1.5 text-sm text-muted">
              {wrong.map((s) => (
                <li key={s} className="line-through">{label(s)}</li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
