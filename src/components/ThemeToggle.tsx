"use client";
import { useSyncExternalStore } from "react";
import { Moon, Sun } from "lucide-react";
import { THEME_KEY } from "@/lib/theme";

const subscribe = (cb: () => void) => {
  const o = new MutationObserver(cb);
  o.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => o.disconnect();
};
const isDark = () => document.documentElement.dataset.theme === "dark";

export function ThemeToggle() {
  const dark = useSyncExternalStore(subscribe, isDark, () => false);
  const label = dark ? "Жарық режимге ауысу" : "Қараңғы режимге ауысу";
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={dark}
      data-tour="theme"
      onClick={() => {
        const next = dark ? "light" : "dark";
        localStorage.setItem(THEME_KEY, next);
        document.documentElement.dataset.theme = next;
      }}
      className="flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-2xl bg-soft px-3 text-sm font-bold text-ink hover:bg-accent-soft"
    >
      {dark ? <Sun className="wiggle size-5" aria-hidden="true" /> : <Moon className="wiggle size-5" aria-hidden="true" />}
      <span className="max-lg:hidden" aria-hidden="true">{dark ? "Жарық режим" : "Қараңғы режим"}</span>
    </button>
  );
}
