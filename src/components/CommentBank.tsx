"use client";
import { useEffect, useState } from "react";
import { BookmarkPlus, X } from "lucide-react";

const KEY = "al_comment_bank";

const PRESETS = [
  "Ойыңды мәтіннен дәйексөзбен дәлелдедің, жарайсың.",
  "Жауабың дұрыс бағытта, бірақ мысал жетпейді: мәтіннен бір үзінді келтір.",
  "Кейіпкердің іс-әрекетін ғана емес, себебін де түсіндір.",
  "Көркемдегіш құралды дұрыс таптың, енді оның мәнін ашып жаз.",
  "Жауапты толық сөйлеммен жаз, ойыңды ретімен баянда.",
  "Емле қателеріне назар аудар: жазғаныңды тапсырмас бұрын қайта оқы.",
];

/**
 * Ready phrases for the feedback box: a click adds one to the textarea. The teacher's own phrases
 * live in this browser only, so nothing about students leaves the page.
 */
export function CommentBank({ target }: { target: string }) {
  const [own, setOwn] = useState<string[]>([]);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) ?? "[]");
      // eslint-disable-next-line react-hooks/set-state-in-effect -- reading the browser's own storage after hydration
      if (Array.isArray(saved)) setOwn(saved.filter((s) => typeof s === "string").slice(0, 20));
    } catch {}
  }, []);

  const box = () => document.getElementById(target) as HTMLTextAreaElement | null;
  const store = (list: string[]) => (setOwn(list), localStorage.setItem(KEY, JSON.stringify(list)));
  const add = (text: string) => {
    const t = box();
    if (!t) return;
    t.value = t.value.trim() ? `${t.value.trim()} ${text}` : text;
    t.focus();
  };

  return (
    <div className="mt-3 flex flex-col gap-2">
      <p className="text-sm text-muted">Пікір банкі: басып қос</p>
      <div className="flex flex-wrap gap-2">
        {[...own, ...PRESETS].map((p, i) => (
          <span key={p} className="inline-flex items-center">
            <button type="button" className="tag bg-soft text-left text-sm hover:bg-accent-soft" onClick={() => add(p)}>
              {p}
            </button>
            {i < own.length && (
              <button type="button" className="ml-1 text-muted" aria-label="Банктен өшіру" onClick={() => store(own.filter((x) => x !== p))}>
                <X className="size-4" aria-hidden="true" />
              </button>
            )}
          </span>
        ))}
      </div>
      <button
        type="button"
        className="btn-ghost h-10 self-start px-4 text-sm"
        onClick={() => {
          const text = box()?.value.trim();
          if (text && text.length <= 300 && !own.includes(text)) store([text, ...own].slice(0, 20));
        }}
      >
        <BookmarkPlus className="size-4" aria-hidden="true" /> Осы пікірді банкке сақтау
      </button>
    </div>
  );
}
