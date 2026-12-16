import Image from "next/image";
import { CloudRain, Hand, Heart, Hourglass, Lightbulb, Moon, PartyPopper, Sparkles } from "lucide-react";

// Қырантайдың сегіз көңіл-күйі: one drawing, eight moods told by a small motion and a speech bubble.
// The motion lives in globals.css (.mood-*), only under prefers-reduced-motion: no-preference.
export const MOODS = {
  joy: { icon: Heart, label: "қуанып тұр", tone: "bg-red text-on-color" },
  think: { icon: Lightbulb, label: "ойланып тұр", tone: "bg-gold text-on-gold" },
  wonder: { icon: Sparkles, label: "таң қалып тұр", tone: "bg-violet text-on-color" },
  sad: { icon: CloudRain, label: "мұңайып тұр", tone: "bg-navy text-on-color" },
  sleep: { icon: Moon, label: "ұйықтап жатыр", tone: "bg-navy-deep text-on-color" },
  support: { icon: Hand, label: "қолдап тұр", tone: "bg-green text-on-color" },
  celebrate: { icon: PartyPopper, label: "тойлап жатыр", tone: "bg-gold text-on-gold" },
  wait: { icon: Hourglass, label: "сені күтіп тұр", tone: "bg-primary text-on-color" },
} as const;
export type Mood = keyof typeof MOODS;

export function Mascot({ size = 120, className = "", priority = false, alt = "Қырантай — оюлы тақия киген бүркіт балапаны", mood }: { size?: number; className?: string; priority?: boolean; alt?: string; mood?: Mood }) {
  const img = (cls: string) => (
    <Image src="/mascot/kyrantay.png" alt={mood && alt ? `${alt}, ${MOODS[mood].label}` : alt} width={size} height={Math.round((size * 490) / 382)} className={cls} priority={priority} />
  );
  if (!mood) return img(className);
  const M = MOODS[mood];
  const placed = /\b(absolute|fixed)\b/.test(className);
  return (
    <span className={`${placed ? "" : "relative"} inline-block ${className}`}>
      {img(`mood-${mood}`)}
      <span className={`mood-bubble absolute -top-1 right-0 grid place-items-center rounded-full shadow-md ${M.tone}`} style={{ width: size * 0.26, height: size * 0.26 }} aria-hidden="true">
        <M.icon style={{ width: size * 0.14, height: size * 0.14 }} />
      </span>
    </span>
  );
}
