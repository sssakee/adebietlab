"use client";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { pluckAt } from "@/lib/pluck";

// Sounds are off until the user turns them on; the choice lives in localStorage.
const KEY = "al_sound";
const subscribe = (cb: () => void) => {
  window.addEventListener("storage", cb);
  window.addEventListener(KEY, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(KEY, cb);
  };
};
const soundOn = () => localStorage.getItem(KEY) === "on";

let ctx: AudioContext | undefined;
type Note = { f: number; to?: number; at?: number; len?: number; vol?: number; wave?: OscillatorType };

/** Plays short synthesized notes; nothing is downloaded. Silent unless the user turned sound on. */
function tones(notes: Note[]) {
  if (!soundOn()) return;
  ctx ??= new AudioContext();
  const now = ctx.currentTime;
  for (const { f, to, at = 0, len = 0.12, vol = 0.12, wave = "sine" } of notes) {
    const t = now + at;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = wave;
    o.frequency.setValueAtTime(f, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g).connect(ctx.destination);
    o.start(t);
    o.stop(t + len + 0.02);
  }
}

/** Dombyra strings for the moments that matter: answers, steps, levels. Through a soft lowpass, like the tune. */
function strings(notes: { f: number; at?: number; vol?: number }[]) {
  if (!soundOn()) return;
  ctx ??= new AudioContext();
  void ctx.resume();
  const soft = ctx.createBiquadFilter();
  soft.type = "lowpass";
  soft.frequency.value = 3200;
  soft.connect(ctx.destination);
  const now = ctx.currentTime + 0.01;
  for (const { f, at = 0, vol = 0.5 } of notes) pluckAt(ctx, soft, f, now + at, vol);
}

/** D minor without its sixth, the frame of the site's own tune (src/lib/music.ts). */
const SCALE = [146.83, 174.61, 196.0, 220.0, 261.63, 293.66, 329.63, 349.23, 392.0, 440.0, 523.25, 587.33];

/** The site's sound palette: soft, short, never louder than a click. */
export const sfx = {
  tap: () => tones([{ f: 620, to: 420, len: 0.07, vol: 0.06 }]),
  pick: () => tones([{ f: 880, len: 0.06, vol: 0.06, wave: "triangle" }, { f: 1175, at: 0.05, len: 0.08, vol: 0.05, wave: "triangle" }]),
  send: () => tones([{ f: 420, to: 840, len: 0.14, vol: 0.07 }]),
  page: () => tones([{ f: 300, to: 520, len: 0.12, vol: 0.035 }]),
  /** A quick shertpe flourish up the strings. */
  step: () => strings([{ f: 293.66, vol: 0.35 }, { f: 440, at: 0.07, vol: 0.4 }]),
  ok: () => strings([{ f: 146.83, vol: 0.3 }, { f: 293.66, at: 0.02, vol: 0.45 }, { f: 440, at: 0.12, vol: 0.5 }, { f: 587.33, at: 0.24, vol: 0.55 }]),
  no: () => strings([{ f: 220, vol: 0.45 }, { f: 174.61, at: 0.16, vol: 0.45 }]),
  /** The rising phrase of our own küy, for a new level. */
  level: () => strings([146.83, 293.66, 440, 523.25, 587.33, 523.25, 440, 587.33].map((f, i) => ({ f, at: i * 0.13 + (i > 4 ? 0.1 : 0), vol: i ? 0.5 : 0.3 }))),
  /** One string per syllable while a line is read out: the line's rhythm can be heard. n is the syllable's place. */
  syllable: (n: number, last = false) => strings([{ f: last ? 146.83 : SCALE[4 + (n % 5)], vol: last ? 0.5 : 0.32 }]),
  /** Higher with every day of the streak, up to the octave. */
  streak: (days: number) => strings([{ f: SCALE[Math.min(SCALE.length - 1, 3 + days)], vol: 0.45 }]),
};

/** Rising notes for a correct answer, two soft low notes otherwise. */
export function playSfx(ok: boolean) {
  (ok ? sfx.ok : sfx.no)();
}

/** Plays once when it appears; with `watch`, plays only when that value changes later. */
export function Sfx({ ok, watch }: { ok: boolean; watch?: unknown }) {
  const first = useRef(watch);
  useEffect(() => {
    if (watch !== undefined && watch === first.current) return;
    playSfx(ok);
  }, [ok, watch]);
  return null;
}

export function SoundToggle() {
  const on = useSyncExternalStore(subscribe, soundOn, () => false);
  return (
    <button
      type="button"
      data-tour="sound"
      title={on ? "Дыбыс қосулы" : "Дыбыс өшірулі"}
      aria-pressed={on}
      onClick={() => {
        localStorage.setItem(KEY, on ? "off" : "on");
        window.dispatchEvent(new Event(KEY));
        if (!on) playSfx(true);
      }}
      className="flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-2xl px-3 lg:justify-start text-sm font-bold text-muted hover:bg-soft hover:text-ink"
    >
      {on ? <Volume2 className="wiggle size-5" aria-hidden="true" /> : <VolumeX className="wiggle size-5" aria-hidden="true" />}
      <span className="max-lg:sr-only">{on ? "Дыбыс қосулы" : "Дыбыс өшірулі"}</span>
    </button>
  );
}
