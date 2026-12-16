import { BookOpen, Feather, Heart, Mic, Rabbit, Scroll, Sparkles, Swords, type LucideIcon } from "lucide-react";

// A drawn cover for each work: a steppe scene in the genre's colours with the genre's emblem.
// No image files and no licences: we draw it ourselves. The colours are the hero tokens, dark in both themes,
// so the white emblem always reads. Each work gets its own sun, hills and stars from its slug.

const GENRE: { test: RegExp; icon: LucideIcon; yurt?: boolean }[] = [
  { test: /батыр/i, icon: Swords, yurt: true },
  { test: /лиро/i, icon: Heart, yurt: true },
  { test: /ертегі/i, icon: Sparkles, yurt: true },
  { test: /аңыз/i, icon: Scroll, yurt: true },
  { test: /мысал/i, icon: Rabbit },
  { test: /толғау/i, icon: Mic },
  { test: /өлең|поэма/i, icon: Feather },
  { test: /.*/, icon: BookOpen },
];
const SKIES = [
  ["var(--color-hero)", "var(--color-blob-a)"],
  ["var(--color-navy-deep)", "var(--color-blob-b)"],
  ["var(--color-blob-b)", "var(--color-blob-a)"],
  ["var(--color-blob-c)", "var(--color-hero)"],
  ["var(--color-blob-a)", "var(--color-navy)"],
  ["var(--color-blob-c)", "var(--color-blob-b)"],
];

/** Small stable number from a string, so a work always gets the same picture. */
function hash(s: string) {
  let h = 7;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h;
}

/**
 * progress (0–1), when given, is how much of the work the student has explored: an untouched cover is
 * almost grey and fills with colour as they work through it (a static blend, no filter).
 */
export function WorkCover({ slug, genre, className = "", progress }: { slug: string; genre: string; className?: string; progress?: number }) {
  const g = GENRE.find((x) => x.test.test(genre))!;
  const Icon = g.icon;
  const h = hash(slug);
  const [from, to] = SKIES[h % SKIES.length];
  const sunX = 24 + ((h >> 4) % 190);
  const hill = 58 + ((h >> 8) % 9);
  const id = `wc-${slug}`;
  const stars = [0, 1, 2, 3, 4, 5].map((i) => ({ x: ((h >> (i * 3)) % 230) + 5, y: ((h >> (i * 5)) % 14) + 43 }));
  return (
    <div className={`relative overflow-hidden ${className}`} aria-hidden="true">
      <svg viewBox="0 0 240 100" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 size-full">
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={from} />
            <stop offset="1" stopColor={to} />
          </linearGradient>
        </defs>
        <rect width="240" height="100" fill={`url(#${id})`} />
        {stars.map((s, i) => (
          <circle key={i} cx={s.x} cy={s.y} r={i % 2 ? 0.8 : 1.2} fill="#fff" opacity="0.7" />
        ))}
        <circle cx={sunX} cy="58" r="10" fill="var(--color-gold)" opacity="0.95" />
        <path d={`M0 ${hill} Q60 ${hill - 14} 120 ${hill - 2} T240 ${hill - 6} V100 H0Z`} fill="#fff" opacity="0.14" />
        <path d={`M0 ${hill + 16} Q70 ${hill + 2} 140 ${hill + 14} T240 ${hill + 10} V100 H0Z`} fill="#000" opacity="0.22" />
        {g.yurt && (
          <g transform={`translate(${sunX > 120 ? 30 : 190} ${hill + 1})`} fill="#fff" opacity="0.85">
            {/* киіз үй */}
            <path d="M0 14 V7 Q10 -3 20 7 V14Z" />
            <rect x="8" y="8" width="4" height="6" fill={from} />
          </g>
        )}
      </svg>
      {progress !== undefined && progress < 1 && (
        <span className="absolute inset-0 bg-muted mix-blend-saturation" style={{ opacity: 0.85 * (1 - progress) }} />
      )}
      {progress === 1 && (
        <span className="absolute right-2 top-2 rounded-full bg-gold px-2 py-0.5 text-xs font-bold text-on-gold">Зерттелді</span>
      )}
      <Icon className="absolute left-1/2 top-[44%] size-[34%] max-h-16 -translate-x-1/2 -translate-y-1/2 text-white" strokeWidth={1.6} />
    </div>
  );
}
