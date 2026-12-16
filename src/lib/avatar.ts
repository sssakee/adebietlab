// «Менің бейнем»: a student figure dressed in national clothes and items, unlocked by total points.
// Pure data and rules; the drawing is src/components/Avatar.tsx.

type Item = readonly [id: string, name: string, points: number];
export const SLOTS: Record<"head" | "body" | "hand" | "extra", { label: string; items: readonly Item[] }> = {
  head: { label: "Бас киім", items: [["taqiya", "Тақия", 0], ["borik", "Бөрік", 40], ["saukele", "Сәукеле", 120], ["kamshat", "Кәмшат бөрік", 250]] },
  body: { label: "Киім", items: [["koilek", "Көйлек", 0], ["kamzol", "Камзол", 30], ["shapan", "Шапан", 90], ["kudeshe", "Оюлы кеудеше", 200]] },
  hand: { label: "Қолында", items: [["none", "Ештеңе", 0], ["kitap", "Кітап", 20], ["qalam", "Қаламұш", 60], ["dombyra", "Домбыра", 150]] },
  extra: { label: "Қосымша", items: [["none", "Ештеңе", 0], ["alqa", "Алқа", 70], ["qyran", "Қырантай иықта", 300]] },
};

export const COLORS = [
  ["primary", "Көк", "var(--color-primary)"],
  ["red", "Қызыл", "var(--color-red)"],
  ["green", "Жасыл", "var(--color-green)"],
  ["violet", "Күлгін", "var(--color-violet)"],
] as const;

export type Slot = keyof typeof SLOTS;
export type Look = { head: string; body: string; hand: string; extra: string; color: string };
export const DEFAULT_LOOK: Look = { head: "taqiya", body: "koilek", hand: "none", extra: "none", color: "primary" };

export const unlocked = (slot: Slot, id: string, points: number) => SLOTS[slot].items.some(([i, , min]) => i === id && points >= min);

/** A stored or submitted look, with anything unknown or still locked replaced by the default. */
export function cleanLook(raw: unknown, points: number): Look {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const pick = (slot: Slot) => (typeof r[slot] === "string" && unlocked(slot, r[slot] as string, points) ? (r[slot] as string) : DEFAULT_LOOK[slot]);
  const color = COLORS.some(([c]) => c === r.color) ? (r.color as string) : DEFAULT_LOOK.color;
  return { head: pick("head"), body: pick("body"), hand: pick("hand"), extra: pick("extra"), color };
}

/** The next item that opens with more points, for a nudge: «тағы 30 ұпай — сәукеле». */
export function nextUnlock(points: number) {
  const all = Object.values(SLOTS).flatMap((s) => s.items).filter(([, , min]) => min > points).sort((a, b) => a[2] - b[2]);
  return all[0] ? { name: all[0][1], need: all[0][2] - points } : null;
}
