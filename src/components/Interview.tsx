"use client";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { LoaderCircle, RotateCcw, Send, Volume2 } from "lucide-react";
import { MicButton } from "./MicButton";
import { useChat } from "./useChat";
import { duckMusic } from "./Music";

/** The interview itself: the same chat endpoint, with the page telling the server who speaks. */
export function Interview({ name, starters, speaker, voice = false }: { name: string; starters: string[]; speaker?: string; voice?: boolean }) {
  const path = usePathname();
  const [left, setLeft] = useState<number | null>(null);
  const [aloud, setAloud] = useState(false);
  const say = useVoice(speaker ?? "", () => setLeft((n) => (n === null ? n : Math.max(0, n - 1))));
  const { msgs, setMsgs, input, setInput, busy, error, setError, send } = useChat(path, (answer) => {
    setLeft((n) => (n === null ? n : Math.max(0, n - 1)));
    if (aloud && voice) say.play(answer);
  });
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let live = true;
    fetch(`/api/chat?path=${encodeURIComponent(path)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => live && j && setLeft(j.remaining))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [path]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [msgs]);

  return (
    <section className="card flex min-h-[28rem] flex-col gap-4" aria-label={`${name}: сұхбат`}>
      <div ref={listRef} className="flex max-h-[60dvh] flex-1 flex-col gap-3 overflow-y-auto" aria-live="polite">
        {!msgs.length && (
          <p className="rounded-2xl bg-soft p-4 text-muted">
            Төмендегі сұрақтың бірін таңда не өзің жаз. {name} шығармадағы оқиғаларға сүйеніп жауап береді.
          </p>
        )}
        {msgs.map((m, i) => (
          <p key={i} className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-3 ${m.role === "user" ? "pop self-end bg-primary text-on-color" : "self-start bg-soft"}`}>
            <span className={m.role === "user" ? "sr-only" : "mb-1 block text-xs font-bold text-primary"}>{m.role === "user" ? "Сен: " : name}</span>
            {m.content || <span className="text-muted">Ойланып жатыр…</span>}
            {voice && m.role === "assistant" && m.content && !(busy && i === msgs.length - 1) && (
              <button type="button" onClick={() => say.play(m.content)} disabled={say.loading === m.content} className="mt-2 flex items-center gap-1.5 text-xs font-bold text-primary hover:underline" aria-label={`${name} жауабын дауыспен тыңдау`}>
                {say.loading === m.content ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : <Volume2 className="size-4" aria-hidden="true" />}
                {say.playing === m.content ? "Сөйлеп тұр…" : "Тыңдау"}
              </button>
            )}
          </p>
        ))}
        {say.error && <p role="alert" className="rounded-2xl bg-gold-soft p-3 text-sm font-bold">{say.error}</p>}
        {error && (
          <p role="alert" className="rounded-2xl bg-red-soft p-3 text-sm font-bold text-red-ink">
            {error}
          </p>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        {starters.map((q) => (
          <button key={q} type="button" className="chip min-h-10 px-3 text-sm" onClick={() => send(q)} disabled={busy}>
            {q}
          </button>
        ))}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          send(input);
        }}
        className="flex items-end gap-2"
      >
        <label htmlFor="interview-input" className="sr-only">
          Сұрағың
        </label>
        <textarea
          id="interview-input"
          rows={2}
          maxLength={2000}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              send(input);
            }
          }}
          placeholder={`${name} кейіпкеріне сұрақ…`}
          className="field resize-none"
        />
        <button className="btn-primary size-12 shrink-0 px-0" disabled={busy || !input.trim()} aria-label="Жіберу">
          <Send className="size-5" aria-hidden="true" />
        </button>
      </form>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <MicButton target="interview-input" />
          {voice && (
            <label className="chip cursor-pointer gap-2 text-sm">
              <input type="checkbox" checked={aloud} onChange={(e) => setAloud(e.target.checked)} className="size-4 accent-primary" />
              <Volume2 className="size-4" aria-hidden="true" /> Дауыспен жауап берсін
            </label>
          )}
        </div>
        {msgs.length > 0 && (
          <button
            type="button"
            className="btn-ghost"
            disabled={busy}
            onClick={() => {
              setMsgs([]);
              setError("");
            }}
          >
            <RotateCcw className="size-4" aria-hidden="true" /> Қайта бастау
          </button>
        )}
      </div>
      <p className="text-xs text-muted">
        Бұл — кейіпкер рөліндегі ЖИ, ол қателесуі мүмкін: шығарманың өзімен тексер. Сұхбат сақталмайды.
        {left !== null && ` Бүгін ${left} сұрақ қалды (Қырантаймен ортақ).`}
      </p>
    </section>
  );
}

/**
 * The character's voice: each answer is read once by the server (ElevenLabs) and kept as a blob for
 * replays, so listening again costs nothing. Music steps back while the character speaks.
 */
function useVoice(speaker: string, onSpend: () => void) {
  const cache = useRef(new Map<string, string>());
  const audio = useRef<HTMLAudioElement | null>(null);
  const [loading, setLoading] = useState("");
  const [playing, setPlaying] = useState("");
  const [error, setError] = useState("");

  useEffect(() => () => audio.current?.pause(), []);

  async function play(text: string) {
    setError("");
    audio.current?.pause();
    let url = cache.current.get(text);
    if (!url) {
      setLoading(text);
      try {
        const res = await fetch("/api/tts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: text.slice(0, 700), speaker }) });
        if (!res.ok) return setError((await res.json().catch(() => ({}))).error ?? "Дауыс жүктелмеді.");
        url = URL.createObjectURL(await res.blob());
        cache.current.set(text, url);
        onSpend();
      } catch {
        return setError("Желі қатесі: дауыс жүктелмеді.");
      } finally {
        setLoading("");
      }
    }
    const a = new Audio(url);
    audio.current = a;
    duckMusic(true);
    setPlaying(text);
    const end = () => (duckMusic(false), setPlaying(""));
    a.onended = end;
    a.onpause = end;
    a.play().catch(end);
  }
  return { play, loading, playing, error };
}
