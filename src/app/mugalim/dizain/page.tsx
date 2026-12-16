import { notFound } from "next/navigation";
import { Sparkles } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { Mascot, MOODS, type Mood } from "@/components/Mascot";
import { WorkCover } from "@/components/WorkCover";
import { Bars } from "@/components/Bars";
import { PoemPage } from "@/components/PoemPage";

export const metadata = { title: "Дизайн жүйесі" };

// Every colour token, so a new one can be checked in both themes before it is used.
const TOKENS = ["bg", "surface", "soft", "sunk", "line", "ink", "muted", "primary", "primary-dark", "primary-edge", "accent-soft", "gold", "gold-2", "gold-soft", "red", "red-ink", "red-soft", "green", "green-ink", "green-soft", "violet", "violet-soft", "violet-faint", "magenta", "navy", "navy-deep", "hero", "zhusan", "zhusan-ink", "zhusan-soft", "kiiz", "kiiz-line"];
const GENRES = ["Батырлар жыры", "Лиро-эпостық жыр", "Ертегі", "Өлең", "Роман", "Әңгіме", "Аңыз", "Мысал"];

/** The building blocks in one place; only in development (`next dev`), never on the live site. */
export default async function DesignSystem() {
  await requireRole("teacher");
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <div className="flex flex-col gap-6">
      <header className="card">
        <p className="text-xs font-bold text-muted">Тек әзірлеуде көрінеді</p>
        <h1 className="text-3xl font-bold">Дизайн жүйесі</h1>
        <p className="mt-2 text-muted">Түсті тек токенмен жаз, қозғалыс тек opacity / translate / scale / rotate. Тақырыпты ауыстырып, екі режимді де тексер.</p>
      </header>

      <section className="card" aria-labelledby="ds-c">
        <h2 id="ds-c" className="mb-4 text-xl font-bold">Түс токендері</h2>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
          {TOKENS.map((t) => (
            <li key={t} className="overflow-hidden rounded-2xl border-2 border-line">
              <span className="block h-14" style={{ background: `var(--color-${t})` }} />
              <code className="block p-2 text-xs">{t}</code>
            </li>
          ))}
        </ul>
      </section>

      <section className="card flex flex-col gap-4" aria-labelledby="ds-t">
        <h2 id="ds-t" className="text-xl font-bold">Мәтін</h2>
        <p className="text-4xl font-bold">Өлең — сөздің патшасы</p>
        <p className="text-2xl font-bold">Беттің тақырыбы (text-2xl)</p>
        <p className="text-lg">Негізгі мәтін, оқушыға арналған (text-lg)</p>
        <p className="text-sm text-muted">Көмекші мәтін (text-sm text-muted)</p>
        <p className="num text-2xl font-bold">1234 / 5678</p>
      </section>

      <section className="card flex flex-col gap-4" aria-labelledby="ds-b">
        <h2 id="ds-b" className="text-xl font-bold">Батырмалар мен өрістер</h2>
        <div className="flex flex-wrap gap-3">
          <button className="btn-primary">btn-primary</button>
          <button className="btn-gold">btn-gold</button>
          <button className="btn-ghost">btn-ghost</button>
          <button className="btn-primary" disabled>disabled</button>
          <span className="chip">chip</span>
          <span className="chip border-primary-edge! bg-primary! text-on-color!">chip таңдалған</span>
          <span className="tag bg-accent-soft text-primary-dark">tag</span>
          <span className="tag bg-violet-soft text-violet"><Sparkles className="size-4" aria-hidden="true" /> ЖИ</span>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div><label htmlFor="ds-f" className="label">label + field</label><input id="ds-f" className="field" placeholder="Жауабың…" /></div>
          <div><label htmlFor="ds-s" className="label">select</label><select id="ds-s" className="field"><option>Абай</option></select></div>
        </div>
        <div className="grid gap-2 sm:grid-cols-4">
          <p role="status" className="rounded-2xl bg-green-soft p-3 font-bold text-green-ink">✓ Сақталды</p>
          <p className="rounded-2xl bg-gold-soft p-3 font-bold">Ескерту</p>
          <p role="alert" className="rounded-2xl bg-red-soft p-3 font-bold text-red-ink">Қате</p>
          <p className="rounded-2xl bg-violet-soft p-3 font-bold text-violet">ЖИ</p>
        </div>
      </section>

      <section className="card" aria-labelledby="ds-m">
        <h2 id="ds-m" className="mb-4 text-xl font-bold">Қырантайдың көңіл күйі</h2>
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {(Object.keys(MOODS) as Mood[]).map((m) => (
            <li key={m} className="flex flex-col items-center gap-2 rounded-2xl bg-soft p-3">
              <Mascot size={90} mood={m} />
              <code className="text-xs">{m}</code>
            </li>
          ))}
        </ul>
      </section>

      <section className="card" aria-labelledby="ds-w">
        <h2 id="ds-w" className="mb-4 text-xl font-bold">Мұқабалар (жанр бойынша)</h2>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {GENRES.map((g, i) => (
            <li key={g}><WorkCover slug={`demo-${i}`} genre={g} className="h-28 rounded-2xl" /><p className="mt-1 text-center text-xs font-bold">{g}</p></li>
          ))}
        </ul>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card" aria-labelledby="ds-g">
          <h2 id="ds-g" className="mb-4 text-xl font-bold">Диаграмма</h2>
          <Bars bars={[{ label: "Мазмұнды білу", pct: 82, n: 24 }, { label: "Өлең құрылысы", pct: 61, n: 20 }, { label: "Өз ойын жазу", pct: 38, n: 18 }]} empty="" />
        </section>
        <section className="card" aria-labelledby="ds-p">
          <h2 id="ds-p" className="mb-4 text-xl font-bold">Өлең беті</h2>
          <PoemPage text={"Бірінші жол,\nекінші жол,\nүшінші жол,\nтөртінші жол.\n\nБесінші жол,\nалтыншы жол."} />
        </section>
      </div>
    </div>
  );
}
