"use client";
import { useState, useTransition } from "react";
import Link from "next/link";
import { MessagesSquare } from "lucide-react";
import { guessHero } from "@/app/oqushy/actions";
import { playSfx } from "./Sfx";

type Card = { id: string; work: string; slug: string } & ({ open: true; name: string; who: string } | { open: false; hint: string; options: string[] });

function Closed({ card, onWin }: { card: Extract<Card, { open: false }>; onWin: (name: string, pts: number) => void }) {
  const [wrong, setWrong] = useState<string[]>([]);
  const [pending, start] = useTransition();
  return (
    <div className="card flex h-full flex-col gap-3 bg-soft">
      <p className="text-xs font-bold text-muted">«{card.work}»</p>
      <p className="text-3xl font-bold text-muted" aria-hidden="true">?</p>
      <p className="flex-1 text-sm">{card.hint}</p>
      <div className="grid grid-cols-2 gap-2">
        {card.options.map((o) => (
          <button key={o} type="button" disabled={pending || wrong.includes(o)} className={`chip min-h-11 justify-center px-2 text-sm ${wrong.includes(o) ? "react-no line-through opacity-50" : ""}`}
            onClick={() => start(async () => {
              const r = await guessHero(card.id, o);
              playSfx(r.ok);
              if (r.ok) onWin(o, r.points);
              else setWrong((w) => [...w, o]);
            })}>
            {o}
          </button>
        ))}
      </div>
    </div>
  );
}

/** The collection: closed cards are a small riddle, open ones show the character and lead to the work. */
export function HeroCards({ cards }: { cards: Card[] }) {
  const [won, setWon] = useState<Record<string, { name: string; pts: number }>>({});
  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {cards.map((c) => {
        const w = won[c.id];
        if (!c.open && !w) return <li key={c.id}><Closed card={c} onWin={(name, pts) => setWon((x) => ({ ...x, [c.id]: { name, pts } }))} /></li>;
        const name = c.open ? c.name : w.name;
        return (
          <li key={c.id} className={w ? "pop" : ""}>
            <div className="card flex h-full flex-col gap-2 border-gold!">
              <p className="text-xs font-bold text-muted">«{c.work}»</p>
              <p className="text-2xl font-bold">{name}</p>
              <p className="flex-1 text-sm">{c.open ? c.who : (c as Extract<Card, { open: false }>).hint}</p>
              {w && <p className="text-sm font-bold text-green-ink">✓ Жинағыңа қосылды{w.pts ? ` · +${w.pts} жұлдыз` : ""}</p>}
              <Link href={`/oqushy/shygarmalar/${c.slug}`} data-nav="forward" className="btn-ghost h-10 self-start px-4 text-sm"><MessagesSquare className="size-4" aria-hidden="true" /> Шығармаға өту</Link>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
