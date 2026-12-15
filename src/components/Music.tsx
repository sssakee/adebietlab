"use client";
import { useEffect, useSyncExternalStore } from "react";
import { Music, VolumeOff } from "lucide-react";
import { hits, stepLength } from "@/lib/music";
import { pluckAt } from "@/lib/pluck";

// Background music is on unless the user turned it off. Browsers only allow sound after the
// first click or key press, so it starts then. The choice lives in localStorage.
const KEY = "al_music";
const subscribe = (cb: () => void) => {
  window.addEventListener("storage", cb);
  window.addEventListener(KEY, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(KEY, cb);
  };
};
const musicOn = () => localStorage.getItem(KEY) !== "off";

const VOLUME = 0.4;
let ctx: AudioContext | undefined;
let master: GainNode | undefined;
let timer: ReturnType<typeof setInterval> | undefined;
let step = 0;
let next = 0;
let ducked = false;

/** Impulse response for the reverb: two channels of noise fading out over `secs`. */
function hall(c: AudioContext, secs: number) {
  const n = Math.round(c.sampleRate * secs);
  const b = c.createBuffer(2, n, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = b.getChannelData(ch);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3);
  }
  return b;
}

function play(c: AudioContext, out: AudioNode, t: number) {
  for (const h of hits(step)) {
    const at = Math.max(c.currentTime, t + h.at + (Math.random() - 0.5) * 0.012); // a human hand is never on the grid
    const vol = h.vol * (0.88 + Math.random() * 0.24);
    pluckAt(c, out, h.f, at, vol * 0.5);
  }
}

function tick() {
  if (!ctx || !master) return;
  if (next < ctx.currentTime + 0.05) next = ctx.currentTime + 0.05;
  while (next < ctx.currentTime + 0.4) {
    play(ctx, master, next);
    next += stepLength(step);
    step++;
  }
}

function level() {
  if (!ctx || !master) return;
  const target = ducked ? 0.0001 : VOLUME;
  master.gain.cancelScheduledValues(ctx.currentTime);
  master.gain.setValueAtTime(Math.max(master.gain.value, 0.0001), ctx.currentTime);
  master.gain.exponentialRampToValueAtTime(target, ctx.currentTime + (target === VOLUME ? 3 : 0.4));
}

function start() {
  if (!ctx) {
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = 0.0001;
    const soft = ctx.createBiquadFilter(); // takes the edge off the strings
    soft.type = "lowpass";
    soft.frequency.value = 2600;
    master.connect(soft).connect(ctx.destination);
    // A little room around the strings: a felt-lined yurt, not a concert hall.
    const room = ctx.createConvolver();
    room.buffer = hall(ctx, 2.6);
    const wet = ctx.createGain();
    wet.gain.value = 0.35;
    soft.connect(room).connect(wet).connect(ctx.destination);
  }
  void ctx.resume();
  level();
  timer ??= setInterval(tick, 100);
  tick();
}

function stop() {
  if (!ctx || !master) return;
  clearInterval(timer);
  timer = undefined;
  master.gain.cancelScheduledValues(ctx.currentTime);
  master.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.15);
  const c = ctx;
  setTimeout(() => !timer && c.suspend(), 800);
}

/** Quiets the music while the microphone listens, so it doesn't end up in the transcript. */
export function duckMusic(on: boolean) {
  ducked = on;
  level();
}

// Phones grant sound only on a finished tap, desktops already on pointerdown: listen to all.
const GESTURES = ["pointerdown", "keydown", "click", "touchend"] as const;

/** Mounted once in the root layout: keeps playing across pages, pauses in a hidden tab. */
export function BackgroundMusic() {
  useEffect(() => {
    const first = () => {
      if (musicOn() && (!timer || ctx?.state !== "running")) start();
    };
    const toggle = () => (musicOn() ? start() : stop());
    const shown = () => {
      if (timer) void (document.hidden ? ctx?.suspend() : ctx?.resume());
    };
    for (const g of GESTURES) document.addEventListener(g, first, { once: true, capture: true });
    window.addEventListener(KEY, toggle);
    document.addEventListener("visibilitychange", shown);
    return () => {
      for (const g of GESTURES) document.removeEventListener(g, first, { capture: true });
      window.removeEventListener(KEY, toggle);
      document.removeEventListener("visibilitychange", shown);
    };
  }, []);
  return null;
}

export function MusicToggle({ className = "" }: { className?: string }) {
  const on = useSyncExternalStore(subscribe, musicOn, () => true);
  return (
    <button
      type="button"
      aria-pressed={on}
      title={on ? "Әуен қосулы" : "Әуен өшірулі"}
      onClick={() => {
        localStorage.setItem(KEY, on ? "off" : "on");
        window.dispatchEvent(new Event(KEY));
      }}
      className={`flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-2xl px-3 text-sm font-bold text-muted hover:bg-soft hover:text-ink lg:justify-start ${className}`}
    >
      {on ? <Music className="wiggle size-5" aria-hidden="true" /> : <VolumeOff className="wiggle size-5" aria-hidden="true" />}
      <span className="max-lg:sr-only">{on ? "Әуен қосулы" : "Әуен өшірулі"}</span>
    </button>
  );
}
