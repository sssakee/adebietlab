import type { Task } from "./ai/schemas";

/** Option letters as on Kazakh school test papers. */
export const LETTERS = "АБВГДЕЖЗИК";
export const letter = (i: number) => LETTERS[i] ?? String(i + 1);

/** The answer key in words, for the teacher's sheet: "Б) Абай", not `1`. */
export function answerText(t: Pick<Task, "type" | "options" | "answer_key">): string {
  const k = t.answer_key;
  const opt = (i: number) => `${letter(i)}) ${t.options[i] ?? "?"}`;
  switch (t.type) {
    case "single_choice":
      return typeof k === "number" ? opt(k) : "—";
    case "multiple_choice":
      return Array.isArray(k) ? (k as number[]).map(opt).join("; ") : "—";
    case "ordering": {
      // key[i] is the place of option i (see scoreTask).
      if (!Array.isArray(k)) return "—";
      const order = t.options.map((o, i) => ({ o, at: Number((k as number[])[i]) })).sort((a, b) => a.at - b.at);
      return order.map((x, n) => `${n + 1}) ${x.o}`).join("  ");
    }
    case "matching":
      return k && typeof k === "object" && !Array.isArray(k) ? Object.entries(k).map(([l, r]) => `${l} — ${r}`).join("; ") : "—";
    case "fill_blank":
      return Array.isArray(k) ? (k as string[]).join(" / ") : "—";
    default:
      return "Ашық жауап: дескриптор бойынша бағаланады";
  }
}

export type Rubric = { criterion: string; level: string; descriptors: { text: string; points: number }[] };

/**
 * Splits a БЖБ/ТЖБ criteria line ("Бағалау критерийі: … Ойлау дағдысының деңгейі: … Дескриптор: … – 1 балл; …")
 * into a table. Free-form criteria come back as one descriptor worth all the points.
 */
export function parseCriteria(criteria: string, points: number): Rubric {
  const grab = (label: RegExp) => criteria.match(label)?.[1]?.trim().replace(/[.;]\s*$/, "") ?? "";
  const criterion = grab(/Бағалау критерийі\s*:\s*([\s\S]*?)(?=Ойлау дағдысының деңгейі|Дескриптор|$)/i);
  const level = grab(/Ойлау дағдысының деңгейі\s*:\s*([\s\S]*?)(?=Дескриптор|$)/i);
  const desc = criteria.match(/Дескриптор(?:лар)?\s*:\s*([\s\S]*)$/i)?.[1] ?? (criterion || level ? "" : criteria);
  const descriptors = desc
    .split(/;\s*|\n+|(?<=\(\d+\)),\s*/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => {
      const m = s.match(/^(.*?)\s*[–—-]\s*(\d+)\s*балл\.?$/i) ?? s.match(/^(.*?)\s*\((\d+)\)\.?$/);
      return m ? { text: m[1].trim(), points: Number(m[2]) } : { text: s.replace(/\.$/, ""), points: 0 };
    });
  // Unscored lines ("Негізгі ой дұрыс") share whatever the scored ones left.
  if (descriptors.length && descriptors.every((d) => !d.points)) {
    if (descriptors.length === 1) descriptors[0].points = points;
    else return { criterion, level, descriptors: [{ text: descriptors.map((d) => d.text).join("; "), points }] };
  }
  return { criterion, level, descriptors };
}
