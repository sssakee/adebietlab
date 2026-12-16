// Айтыс: two players take turns writing a four-line stanza. Rule-based scoring, no AI.
import { countSyllables, rhymes, words } from "./poem";

export type Meter = "qara" | "zhyr";

export const METERS: Record<Meter, { name: string; ok: (n: number) => boolean; hint: string }> = {
  qara: { name: "Қара өлең", ok: (n) => n === 11, hint: "әр жолда 11 буын" },
  zhyr: { name: "Жыр", ok: (n) => n === 7 || n === 8, hint: "әр жолда 7–8 буын" },
};

/** Pairs of sides: each akyn defends one. */
export const TOPICS: [string, string][] = [
  ["Қыс", "Жаз"],
  ["Ауыл", "Қала"],
  ["Кітап", "Телефон"],
  ["Білім", "Байлық"],
  ["Жастық", "Даналық"],
  ["Таң", "Түн"],
  ["Дала", "Тау"],
  ["Еңбек", "Демалыс"],
];

export type LineScore = { syllables: number; meter: boolean; rhyme: boolean | null };
export type StanzaScore = { lines: LineScore[]; scheme: boolean; reply: string | null; total: number };

/**
 * Score one stanza: +2 for each line in meter, +1 when lines 2 and 4 rhyme with line 1
 * (қара өлең ұйқасы а-а-б-а), +2 for the full scheme, +1 for picking up a word from the rival's stanza.
 */
export function scoreStanza(lines: string[], meter: Meter, rival: string[] = []): StanzaScore {
  const first = lines[0] ?? "";
  const scored: LineScore[] = lines.map((l, i) => {
    const syllables = countSyllables(l);
    return { syllables, meter: METERS[meter].ok(syllables), rhyme: i === 1 || i === 3 ? rhymes(first, l) : null };
  });
  const scheme = scored.length === 4 && scored[1].rhyme === true && scored[3].rhyme === true && !rhymes(first, lines[2]);
  const theirs = new Set(rival.flatMap(words).filter((w) => w.length >= 4));
  const reply = lines.flatMap(words).find((w) => theirs.has(w)) ?? null;
  const total =
    scored.reduce((n, s) => n + (s.meter ? 2 : 0) + (s.rhyme ? 1 : 0), 0) + (scheme ? 2 : 0) + (reply ? 1 : 0);
  return { lines: scored, scheme, reply, total };
}
