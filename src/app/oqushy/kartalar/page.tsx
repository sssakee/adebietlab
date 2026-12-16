import { requireRole } from "@/lib/auth";
import { sql } from "@/lib/db";
import { PageHead } from "@/components/PageHead";
import { HeroCards } from "@/components/HeroCards";
import { HEROES, heroOptions, hideName } from "@/lib/heroes";

export const metadata = { title: "Кейіпкер карточкалары" };

export default async function Heroes() {
  const u = await requireRole("student");
  const [won, works] = await Promise.all([
    sql<{ reason: string }[]>`select reason from points_log where student_id = ${u.id} and reason like 'hero:%'`,
    sql<{ slug: string; title: string }[]>`select slug, title from works`,
  ]);
  const open = new Set(won.map((r) => r.reason.slice(5)));
  const title = new Map(works.map((w) => [w.slug, w.title]));
  // A closed card never carries its name to the browser: only the hidden description and four options.
  const cards = HEROES.filter((h) => title.has(h.slug)).map((h) =>
    open.has(h.id) ? { id: h.id, work: title.get(h.slug)!, slug: h.slug, open: true as const, name: h.name, who: h.who } : { id: h.id, work: title.get(h.slug)!, slug: h.slug, open: false as const, hint: hideName(h), options: heroOptions(h.id) },
  );
  return (
    <div className="flex flex-col gap-6">
      <PageHead title="Кейіпкер карточкалары" sub="Сипаттамасынан кейіпкерді таны: дұрыс тапсаң, карточка жинағыңа қосылады." stats={[["Жиналды", open.size], ["Барлығы", cards.length]]} />
      <HeroCards cards={cards} />
    </div>
  );
}
