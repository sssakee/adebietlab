"use client";
import { useEffect, useRef, useState } from "react";
import { Headphones, LoaderCircle } from "lucide-react";
import { duckMusic } from "./Music";

/** «Шолуды тыңдау»: the summary read aloud by a narrator, made once for the whole school. */
export function WorkAudio({ slug }: { slug: string }) {
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const ref = useRef<HTMLAudioElement>(null);
  useEffect(() => () => duckMusic(false), []);

  async function load() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch(`/api/work-audio/${slug}`);
      if (!res.ok) return setError((await res.json().catch(() => ({}))).error ?? "Аудио жүктелмеді.");
      setUrl(URL.createObjectURL(await res.blob()));
    } catch {
      setError("Желі қатесі: аудио жүктелмеді.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-4 flex flex-col gap-2">
      {url ? (
        <audio ref={ref} src={url} controls autoPlay className="w-full" onPlay={() => duckMusic(true)} onPause={() => duckMusic(false)} onEnded={() => duckMusic(false)}>
          <track kind="captions" />
        </audio>
      ) : (
        <button type="button" className="btn-ghost self-start" onClick={load} disabled={busy}>
          {busy ? <LoaderCircle className="size-5 animate-spin" aria-hidden="true" /> : <Headphones className="size-5" aria-hidden="true" />}
          {busy ? "Диктор оқып жатыр…" : "Шолуды тыңдау"}
        </button>
      )}
      {error && <p role="alert" className="text-sm font-bold text-red-ink">{error}</p>}
    </div>
  );
}
