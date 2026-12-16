"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { Mic, Square, Trash2 } from "lucide-react";
import { deleteVoice, saveVoice } from "@/app/mugalim/actions";
import { duckMusic } from "./Music";

const LIMIT = 20;

/** Plays a stored voice comment; the background music steps aside while it speaks. */
export function VoicePlayer({ subId, stamp }: { subId: string; stamp: string }) {
  return (
    <audio controls preload="none" src={`/api/voice/${subId}?v=${encodeURIComponent(stamp)}`} className="w-full max-w-md"
      onPlay={() => duckMusic(true)} onPause={() => duckMusic(false)} onEnded={() => duckMusic(false)} />
  );
}

/** Teacher records a short voice comment (up to 20 s) for the student. */
export function VoiceNote({ subId, stamp }: { subId: string; stamp: string | null }) {
  const [rec, setRec] = useState<MediaRecorder | null>(null);
  const [left, setLeft] = useState(LIMIT);
  const [msg, setMsg] = useState("");
  const [current, setCurrent] = useState(stamp);
  const [pending, start] = useTransition();
  const timer = useRef<ReturnType<typeof setInterval>>(undefined);

  useEffect(() => () => clearInterval(timer.current), []);

  const stop = () => rec?.state === "recording" && rec.stop();

  const record = async () => {
    setMsg("");
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") return setMsg("Бұл браузер дыбыс жаза алмайды.");
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      return setMsg("Микрофонға рұқсат берілмеді. Мекенжай жолындағы белгіден рұқсат беріңіз.");
    }
    duckMusic(true);
    const mime = ["audio/webm;codecs=opus", "audio/mp4", "audio/ogg"].find((m) => MediaRecorder.isTypeSupported(m));
    const r = new MediaRecorder(stream, { ...(mime && { mimeType: mime }), audioBitsPerSecond: 48000 });
    const chunks: Blob[] = [];
    r.ondataavailable = (e) => chunks.push(e.data);
    r.onstop = () => {
      clearInterval(timer.current);
      stream.getTracks().forEach((t) => t.stop());
      duckMusic(false);
      setRec(null);
      const blob = new Blob(chunks, { type: r.mimeType });
      const fd = new FormData();
      fd.append("audio", blob, "voice");
      start(async () => {
        const res = await saveVoice(subId, fd);
        if (res.error) setMsg(res.error);
        else {
          setCurrent(String(Date.now()));
          setMsg("✓ Дауыстық пікір сақталды. Оқушы нәтиже бетінде тыңдайды.");
        }
      });
    };
    r.start();
    setRec(r);
    setLeft(LIMIT);
    let s = LIMIT;
    timer.current = setInterval(() => {
      s -= 1;
      setLeft(s);
      if (s <= 0) r.stop();
    }, 1000);
  };

  const remove = () =>
    start(async () => {
      await deleteVoice(subId);
      setCurrent(null);
      setMsg("Дауыстық пікір өшірілді.");
    });

  return (
    <section className="card" aria-labelledby="voice">
      <h2 id="voice" className="text-lg font-bold">Дауыстық пікір</h2>
      <p className="mt-1 text-sm text-muted">20 секундқа дейін айтыңыз: жазғаннан гөрі жылы естіледі.</p>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        {rec ? (
          <button type="button" onClick={stop} className="btn-primary gap-2">
            <Square className="size-4" aria-hidden="true" /> Тоқтату · <span className="num">{left}</span> с
          </button>
        ) : (
          <button type="button" onClick={record} disabled={pending} className="btn-ghost gap-2">
            <Mic className="size-4 text-primary" aria-hidden="true" /> {pending ? "Сақталып жатыр…" : current ? "Қайта жазу" : "Жазу"}
          </button>
        )}
        {current && !rec && (
          <>
            <VoicePlayer subId={subId} stamp={current} />
            <button type="button" onClick={remove} disabled={pending} className="btn-ghost gap-2 text-red-ink">
              <Trash2 className="size-4" aria-hidden="true" /> Өшіру
            </button>
          </>
        )}
      </div>
      {msg && <p role="status" className="mt-2 text-sm font-bold">{msg}</p>}
    </section>
  );
}
