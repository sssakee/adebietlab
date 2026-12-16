import type { SkillScore } from "./SkillRosette";

// «Менің киіз үйім»: each of the six skills raises one part of a yurt. A part stands once its
// skill reaches RAISE per cent; until then it is a dashed outline of what is still to build.
const RAISE = 60;

export const YURT_PARTS = [
  { skill: "Мазмұнды білу", part: "Кереге", hint: "қабырға торы" },
  { skill: "Оқиға реті мен құрылым", part: "Есік", hint: "сырлы есік" },
  { skill: "Байланыс табу", part: "Уық", hint: "күмбездің сырықтары" },
  { skill: "Өлең құрылысы", part: "Туырлық", hint: "киіз жабу" },
  { skill: "Өз ойын жазу", part: "Басқұр", hint: "оюлы белдеу" },
  { skill: "Шығармашылық ой", part: "Шаңырақ", hint: "үйдің төбесі" },
] as const;

export function Yurt({ scores }: { scores: SkillScore[] }) {
  const by = new Map(scores.map((s) => [s.label, s]));
  const up = (skill: string) => (by.get(skill)?.pct ?? 0) >= RAISE;
  const [kerege, esik, uyq, tuyrlyq, baskur, shanyraq] = YURT_PARTS.map((p) => up(p.skill));
  const n = [kerege, esik, uyq, tuyrlyq, baskur, shanyraq].filter(Boolean).length;
  const ghost = { fill: "none", stroke: "var(--color-muted-line)", strokeDasharray: "4 4", strokeWidth: 1.5 } as const;
  const lattice = Array.from({ length: 9 }, (_, i) => 44 + i * 19);
  return (
    <div className="grid items-center gap-6 md:grid-cols-[300px_1fr]">
      <svg viewBox="0 0 240 190" className="mx-auto w-full max-w-80" role="img" aria-label={`Киіз үй: ${n} / 6 бөлігі тұрғызылды`}>
        <ellipse cx="120" cy="172" rx="112" ry="10" fill="var(--color-green-soft)" />
        {/* туырлық: the felt over the walls */}
        {tuyrlyq ? <rect className="rise" x="36" y="100" width="168" height="70" rx="4" fill="var(--color-gold-soft)" /> : <rect x="36" y="100" width="168" height="70" rx="4" {...ghost} />}
        {/* кереге: the lattice wall */}
        <g className={kerege ? "rise" : ""} stroke={kerege ? "var(--color-hair)" : "var(--color-muted-line)"} strokeWidth={kerege ? 2 : 1} strokeDasharray={kerege ? undefined : "3 4"} opacity={kerege ? 0.8 : 1}>
          {lattice.map((x) => <path key={x} d={`M${x - 8} 104 L ${x + 11} 168 M${x + 11} 104 L ${x - 8} 168`} />)}
        </g>
        {/* уық: the roof poles from the wall top to the crown */}
        {uyq ? (
          <g className="rise">
            <path d="M30 102 C 60 66, 96 46, 108 42 L 132 42 C 144 46, 180 66, 210 102 Z" fill="var(--color-surface)" stroke="var(--color-red)" strokeWidth="2" />
            {[-80, -50, -20, 20, 50, 80].map((dx) => <path key={dx} d={`M${120 + dx} 101 L ${120 + dx / 7} 44`} stroke="var(--color-red)" strokeWidth="2.5" strokeLinecap="round" />)}
          </g>
        ) : (
          <path d="M30 102 C 60 66, 96 46, 108 42 L 132 42 C 144 46, 180 66, 210 102 Z" {...ghost} />
        )}
        {/* басқұр: the ornamental band round the top of the wall */}
        {baskur ? (
          <g className="rise">
            <rect x="34" y="98" width="172" height="10" fill="var(--color-red)" />
            <path d={Array.from({ length: 14 }, (_, i) => `M${40 + i * 12} 103 q 3 -4 6 0 q 3 4 6 0`).join(" ")} fill="none" stroke="var(--color-gold)" strokeWidth="1.8" />
          </g>
        ) : (
          <rect x="34" y="98" width="172" height="10" {...ghost} />
        )}
        {/* есік: the carved door */}
        {esik ? (
          <g className="rise">
            <rect x="104" y="124" width="32" height="46" rx="3" fill="var(--color-gold)" />
            <path d="M108 130 h24 M108 164 h24 M120 130 v34" stroke="var(--color-red)" strokeWidth="2" />
            <path d="M112 147 c 0 -5 8 -5 8 0 c 0 -5 8 -5 8 0" fill="none" stroke="var(--color-red)" strokeWidth="2" />
          </g>
        ) : (
          <rect x="104" y="124" width="32" height="46" rx="3" {...ghost} />
        )}
        {/* шаңырақ: the crown */}
        {shanyraq ? (
          <g className="rise">
            <circle cx="120" cy="40" r="16" fill="var(--color-gold)" stroke="var(--color-hair)" strokeWidth="2" />
            <path d="M106 34 h28 M106 46 h28 M114 26 v28 M126 26 v28" stroke="var(--color-hair)" strokeWidth="2" />
          </g>
        ) : (
          <circle cx="120" cy="40" r="16" {...ghost} />
        )}
      </svg>
      <div>
        <p className="mb-3 font-bold">{n === 6 ? "Шаңырақ көтерілді! Киіз үйің толық тұрды." : `Тұрғызылғаны: ${n} / 6. Әр бөлік бір дағдының ${RAISE}%-ына жеткенде орнына қойылады.`}</p>
        <ul className="grid gap-2 sm:grid-cols-2">
          {YURT_PARTS.map((p) => {
            const s = by.get(p.skill);
            return (
              <li key={p.part} className={`rounded-2xl px-3 py-2 text-sm ${up(p.skill) ? "bg-green-soft" : "bg-soft"}`}>
                <b>{p.part}</b> <span className="text-muted">({p.hint})</span>
                <span className="block text-xs">{p.skill}: {s ? `${s.pct}%` : "әлі жоқ"}</span>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
