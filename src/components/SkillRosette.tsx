import Link from "next/link";
import { ArrowRight } from "lucide-react";

// «Сауат картасы»: the student's six skills as one ornament. Each petal of the rosette is a skill;
// it grows and fills with colour as the skill does, so a weak skill reads as a small, pale petal.

export const SKILLS = [
  { label: "Мазмұнды білу", color: "var(--color-primary)", next: "Бәйгедегі бүгінгі викторинадан өт.", href: "/oqushy/baige" },
  { label: "Оқиға реті мен құрылым", color: "var(--color-green)", next: "Оқиға желісін ретке қойып көр.", href: "/oqushy/zertkhana" },
  { label: "Байланыс табу", color: "var(--color-violet)", next: "Кейіпкер картасында жаңа байланыс тап.", href: "/oqushy/zertkhana/karta/kozy-korpesh" },
  { label: "Өлең құрылысы", color: "var(--color-gold)", next: "«Қыс» өлеңінің ырғағын тыңдап, өлшемін анықта.", href: "/oqushy/zertkhana/olen/abai-qys" },
  { label: "Өз ойын жазу", color: "var(--color-red)", next: "Мұғалімнің ашық сұрағына толық жауап жаз.", href: "/oqushy/tapsyrmalar" },
  { label: "Шығармашылық ой", color: "var(--color-magenta)", next: "Шығармашылық зертханада кейіпкерге хат жаз.", href: "/oqushy/shygarmashylyq/kozy-korpesh" },
] as const;

export type SkillScore = { label: string; pct: number; n: number };

// One petal pointing up from the centre (100, 100); rotated for each skill.
const PETAL = "M100 100 C 78 78, 80 34, 100 14 C 120 34, 122 78, 100 100 Z";

export function SkillRosette({ scores }: { scores: SkillScore[] }) {
  const by = new Map(scores.map((s) => [s.label, s]));
  const known = SKILLS.filter((s) => by.has(s.label));
  const weakest = known.length ? known.reduce((a, b) => (by.get(a.label)!.pct <= by.get(b.label)!.pct ? a : b)) : SKILLS[0];
  const untried = SKILLS.find((s) => !by.has(s.label));
  const tip = untried ?? weakest;
  return (
    <div className="grid items-center gap-6 md:grid-cols-[260px_1fr]">
      <svg viewBox="0 0 200 200" className="mx-auto w-full max-w-64" role="img" aria-label="Сауат картасы: алты дағды оюы">
        <circle cx="100" cy="100" r="92" fill="none" stroke="var(--color-line)" strokeDasharray="3 5" />
        {SKILLS.map((s, i) => {
          const sc = by.get(s.label);
          const k = sc ? 0.3 + 0.7 * (sc.pct / 100) : 1;
          return (
            <g key={s.label} transform={`rotate(${i * 60} 100 100)`}>
              {/* the full petal as a faint outline: how far the skill can still grow */}
              <path d={PETAL} fill="none" stroke={s.color} strokeOpacity="0.35" strokeDasharray={sc ? undefined : "4 4"} />
              {sc && <path d={PETAL} className="petal" fill={s.color} fillOpacity={0.35 + 0.65 * (sc.pct / 100)} style={{ scale: k, "--i": i } as React.CSSProperties} />}
            </g>
          );
        })}
        <circle cx="100" cy="100" r="13" fill="var(--color-gold)" />
        <circle cx="100" cy="100" r="5" fill="var(--color-surface)" />
      </svg>
      <div>
        <ul className="grid gap-2 sm:grid-cols-2">
          {SKILLS.map((s) => {
            const sc = by.get(s.label);
            return (
              <li key={s.label} className="flex items-center gap-2 text-sm">
                <span className="size-3 shrink-0 rounded-full" style={{ background: s.color }} aria-hidden="true" />
                <span className="flex-1 font-medium">{s.label}</span>
                <span className="num font-bold">{sc ? `${sc.pct}%` : "—"}</span>
              </li>
            );
          })}
        </ul>
        <Link href={tip.href} data-nav="forward" className="mt-5 flex items-center gap-3 rounded-2xl bg-gold-soft p-4 font-bold hover:bg-accent-soft">
          <span className="flex-1">
            <span className="block text-xs text-muted">{untried ? "Әлі ашылмаған жапырақ" : "Келесі қадам: ең әлсіз дағды"}</span>
            {tip.label}: {tip.next}
          </span>
          <ArrowRight className="size-5 shrink-0" aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}
