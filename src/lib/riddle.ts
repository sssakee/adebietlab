// «Құпия шығарма»: one riddle a day for the whole site. Five clues from our own catalogue data
// (genre, grades, the author's years, the author's initial, our own summary with the title hidden),
// never from the work's text.

export type RiddleWork = { slug: string; title: string; author: string; author_years: string | null; genre: string; grades: number[]; summary: string };
export type Riddle = { slug: string; clues: string[] };

export const RIDDLE_TRIES = 5;

/** Small stable number from a string, so everyone gets the same riddle on the same day. */
function hash(s: string) {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  return h;
}

const FOLK = /халық/i;

/** The summary's first sentence with every word of the title (and its endings) replaced by «…». */
export function maskTitle(summary: string, title: string) {
  const first = summary.split(/(?<=[.!?])\s/)[0] ?? "";
  const stems = title
    .toLowerCase()
    .split(/[^а-яәғқңөұүһіё]+/)
    .filter((w) => w.length > 2)
    .map((w) => w.slice(0, Math.max(3, w.length - 2)));
  return first.replace(/[А-Яа-яӘәҒғҚқҢңӨөҰұҮүҺһІіЁё]+/g, (w) => (stems.some((s) => w.toLowerCase().startsWith(s)) ? "…" : w));
}

export function riddleFor(works: RiddleWork[], day: string): Riddle | null {
  const pool = works.filter((w) => w.summary.trim().length > 40).sort((a, b) => a.slug.localeCompare(b.slug));
  if (!pool.length) return null;
  const w = pool[hash(day) % pool.length];
  const folk = FOLK.test(w.author);
  return {
    slug: w.slug,
    clues: [
      `Жанры: ${w.genre.toLowerCase()}.`,
      w.grades.length ? `Мектепте ${w.grades.join(", ")}-сыныпта оқылады.` : "Мектеп бағдарламасындағы шығарма.",
      folk ? "Авторы белгісіз: халық ауыз әдебиетінің мұрасы." : w.author_years ? `Авторы ${w.author_years} жылдары өмір сүрген.` : "Авторы — қазіргі жазушы.",
      folk ? `Атауында ${w.title.split(/\s+/).length} сөз бар.` : `Авторының аты «${w.author[0]}» әрпінен басталады.`,
      `Сипаттамасынан: «${maskTitle(w.summary, w.title)}»`,
    ],
  };
}

/** The result as coloured squares to share: red for a wrong try, green for the right one. */
export function shareLine(day: string, tries: number, solved: boolean) {
  const squares = "🟥".repeat(solved ? tries - 1 : tries) + (solved ? "🟩" : "") + "⬜".repeat(RIDDLE_TRIES - tries);
  return `ӘдебиетLab · Құпия шығарма ${day.slice(8, 10)}.${day.slice(5, 7)}\n${solved ? tries : "✗"}/${RIDDLE_TRIES} ${squares}`;
}
