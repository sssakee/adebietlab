// «Кейіпкер карточкалары»: one card per character in characters.ts. A closed card shows only the
// description with the name hidden; the student picks the name from four. Pure rules, tested.
import { CHARACTERS } from "./characters";

export type Hero = { id: string; slug: string; name: string; who: string };

export const HEROES: Hero[] = Object.entries(CHARACTERS).flatMap(([slug, list]) => list.map((c, i) => ({ id: `${slug}:${i}`, slug, name: c.name, who: c.who })));

const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

/** The description with every word of the name blanked, so the card does not give itself away. */
export function hideName(h: Hero) {
  const words = h.name.split(/\s+/).filter((w) => w.length > 2);
  return words.reduce((t, w) => t.replace(new RegExp(w.slice(0, Math.max(3, w.length - 2)) + "\\p{L}*", "giu"), "…"), h.who);
}

/** Four names, the right one among them, in an order that is the same on every visit. */
export function heroOptions(id: string): string[] {
  const h = HEROES.find((x) => x.id === id);
  if (!h) return [];
  const others = [...new Set(HEROES.filter((x) => x.name !== h.name).map((x) => x.name))].sort((a, b) => hash(id + a) - hash(id + b)).slice(0, 3);
  return [h.name, ...others].sort((a, b) => hash(a + id) - hash(b + id));
}
