import { COLORS, type Look } from "@/lib/avatar";

// The student figure, drawn here in SVG (no image files, no licence). Every colour is a token.
// viewBox 0 0 160 180: head centre (80, 66), shoulders at y≈118.

const GOLD = "var(--color-gold)";
const INK = "var(--color-ink)";

export function Avatar({ look, size = 160, className = "", label = "Менің бейнем" }: { look: Look; size?: number; className?: string; label?: string }) {
  const cloth = COLORS.find(([c]) => c === look.color)?.[2] ?? "var(--color-primary)";
  return (
    <svg viewBox="0 0 160 180" width={size} height={(size * 180) / 160} className={className} {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}>
      <circle cx="80" cy="92" r="78" fill="var(--color-accent-soft)" />
      {/* ornament ring */}
      <circle cx="80" cy="92" r="72" fill="none" stroke={GOLD} strokeWidth="2" strokeDasharray="2 7" strokeLinecap="round" />
      <Body kind={look.body} cloth={cloth} />
      {/* neck and head */}
      <rect x="72" y="84" width="16" height="16" rx="6" fill="var(--color-skin-shade)" />
      <circle cx="80" cy="66" r="25" fill="var(--color-skin)" />
      <path d="M56 62 C 58 42, 102 42, 104 62 C 96 52, 64 52, 56 62 Z" fill="var(--color-hair)" />
      <circle cx="71" cy="68" r="2.6" fill={INK} />
      <circle cx="89" cy="68" r="2.6" fill={INK} />
      <circle cx="66" cy="76" r="4" fill="var(--color-red)" opacity="0.18" />
      <circle cx="94" cy="76" r="4" fill="var(--color-red)" opacity="0.18" />
      <path d="M73 78 Q 80 84 87 78" fill="none" stroke={INK} strokeWidth="2" strokeLinecap="round" />
      <Head kind={look.head} cloth={cloth} />
      {look.extra === "alqa" && (
        <g>
          <path d="M66 102 Q 80 116 94 102" fill="none" stroke={GOLD} strokeWidth="2.5" />
          <circle cx="80" cy="112" r="4.5" fill={GOLD} />
          <circle cx="72" cy="108" r="2" fill="var(--color-red)" />
          <circle cx="88" cy="108" r="2" fill="var(--color-red)" />
        </g>
      )}
      {look.extra === "qyran" && <image href="/mascot/kyrantay.png" x="12" y="62" width="40" height="51" />}
      <Hand kind={look.hand} />
    </svg>
  );
}

function Body({ kind, cloth }: { kind: string; cloth: string }) {
  const torso = "M40 170 C 40 128, 54 110, 80 108 C 106 110, 120 128, 120 170 Z";
  return (
    <g>
      <path d={torso} fill={kind === "koilek" ? cloth : "var(--color-surface)"} />
      {kind === "kamzol" && <path d="M46 170 C 46 132, 58 114, 72 110 L 80 150 L 88 110 C 102 114, 114 132, 114 170 Z" fill={cloth} />}
      {kind === "shapan" && (
        <g>
          <path d="M36 172 C 36 126, 52 108, 74 106 L 80 172 Z" fill={cloth} />
          <path d="M124 172 C 124 126, 108 108, 86 106 L 80 172 Z" fill={cloth} />
          <path d="M74 106 L 80 172 M86 106 L 80 172" stroke={GOLD} strokeWidth="3" />
          <path d="M44 150 h 22 M94 150 h 22" stroke={GOLD} strokeWidth="2" strokeDasharray="3 3" />
        </g>
      )}
      {kind === "kudeshe" && (
        <g>
          <path d="M46 170 C 46 132, 58 114, 72 110 L 80 150 L 88 110 C 102 114, 114 132, 114 170 Z" fill={cloth} />
          {/* қошқар мүйіз: two curls on the chest */}
          <path d="M60 140 c 0 -8 10 -8 10 0 c 0 6 -6 6 -6 2 M100 140 c 0 -8 -10 -8 -10 0 c 0 6 6 6 6 2" fill="none" stroke={GOLD} strokeWidth="2.5" strokeLinecap="round" />
          <path d="M56 158 h 48" stroke={GOLD} strokeWidth="2" strokeDasharray="4 3" />
        </g>
      )}
    </g>
  );
}

function Head({ kind, cloth }: { kind: string; cloth: string }) {
  if (kind === "taqiya")
    return (
      <g>
        <path d="M58 52 C 58 30, 102 30, 102 52 Z" fill={cloth} />
        <path d="M62 47 q 4 -6 8 0 q 4 -6 8 0 q 4 -6 8 0 q 4 -6 8 0" fill="none" stroke={GOLD} strokeWidth="2" />
      </g>
    );
  if (kind === "borik")
    return (
      <g>
        <path d="M60 46 C 60 24, 100 24, 100 46 Z" fill={cloth} />
        <rect x="52" y="42" width="56" height="12" rx="6" fill="var(--color-hair)" opacity="0.75" />
      </g>
    );
  if (kind === "saukele")
    return (
      <g>
        <path d="M62 50 L 74 6 L 86 6 L 98 50 Z" fill={cloth} />
        <path d="M66 40 h 28 M69 28 h 22 M72 16 h 16" stroke={GOLD} strokeWidth="2.5" />
        <circle cx="80" cy="5" r="4" fill={GOLD} />
        <path d="M86 8 C 96 -2, 104 10, 92 14" fill="var(--color-surface)" stroke="var(--color-line)" />
        <path d="M60 50 v 22 M100 50 v 22" stroke={GOLD} strokeWidth="2" strokeDasharray="2 3" />
      </g>
    );
  if (kind === "kamshat")
    return (
      <g>
        <path d="M62 44 C 64 20, 96 20, 98 44 Z" fill={cloth} />
        <rect x="50" y="40" width="60" height="15" rx="7.5" fill="var(--color-muted)" />
        <path d="M80 22 v -8" stroke={GOLD} strokeWidth="3" strokeLinecap="round" />
      </g>
    );
  return null;
}

function Hand({ kind }: { kind: string }) {
  if (kind === "kitap")
    return (
      <g transform="rotate(-8 128 140)">
        <rect x="112" y="124" width="34" height="26" rx="3" fill="var(--color-red)" />
        <rect x="116" y="127" width="27" height="20" rx="2" fill="var(--color-surface)" />
        <path d="M129 127 v 20" stroke="var(--color-line)" />
      </g>
    );
  if (kind === "qalam")
    return (
      <g>
        <path d="M120 156 L 144 104 C 154 112, 148 132, 124 152 Z" fill="var(--color-surface)" stroke={INK} strokeWidth="1.5" />
        <path d="M122 154 L 142 110" stroke={INK} strokeWidth="1.2" />
      </g>
    );
  if (kind === "dombyra")
    return (
      <g transform="rotate(28 128 132)">
        <rect x="124" y="58" width="8" height="70" rx="3" fill="var(--color-hair)" />
        <path d="M128 120 C 110 128, 112 170, 128 172 C 144 170, 146 128, 128 120 Z" fill={GOLD} stroke="var(--color-hair)" strokeWidth="2" />
        <circle cx="128" cy="150" r="5" fill="var(--color-hair)" />
        <path d="M126 60 v 100 M130 60 v 100" stroke="var(--color-surface)" strokeWidth="0.8" />
      </g>
    );
  return null;
}
