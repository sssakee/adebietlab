"use client";
import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { Keyboard, X } from "lucide-react";

const typing = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));

/** Keyboard: «?» lists the shortcuts, 1–9 open the menu items, «/» jumps to the search field. */
export function Shortcuts({ nav }: { nav: { href: string; label: string }[] }) {
  const ref = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || typing(e.target)) return;
      if (e.key === "?") {
        e.preventDefault();
        if (ref.current?.open) ref.current.close();
        else ref.current?.showModal();
      } else if (e.key === "/") {
        const s = document.querySelector<HTMLInputElement>("[role=search] input, input[type=search]");
        if (s) {
          e.preventDefault();
          s.focus();
        }
      } else if (/^[1-9]$/.test(e.key) && nav[Number(e.key) - 1]) {
        router.push(nav[Number(e.key) - 1].href);
      }
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [nav, router]);

  const rows: [string, string][] = [
    ["?", "Осы тізімді ашу не жабу"],
    ["/", "Іздеу жолына өту"],
    ...nav.slice(0, 9).map((n, i): [string, string] => [String(i + 1), n.label]),
    ["Esc", "Чатты не терезені жабу"],
    ["← →", "Жылдам тексеруде: кейінге қалдыру / растау"],
  ];
  return (
    <dialog ref={ref} aria-labelledby="keys-title" className="m-auto w-[min(26rem,92vw)] rounded-[28px] bg-surface p-6 text-ink shadow-2xl backdrop:bg-navy-deep/60" onClick={(e) => e.target === ref.current && ref.current.close()}>
      <div className="mb-4 flex items-center gap-3">
        <Keyboard className="size-6 text-primary" aria-hidden="true" />
        <h2 id="keys-title" className="flex-1 text-xl font-bold">Пернелер</h2>
        <button type="button" onClick={() => ref.current?.close()} className="grid size-10 place-items-center rounded-full hover:bg-soft" aria-label="Жабу">
          <X className="size-5" aria-hidden="true" />
        </button>
      </div>
      <dl className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-2 text-sm">
        {rows.map(([k, v]) => (
          <div key={k} className="contents">
            <dt><kbd className="num inline-grid min-w-9 place-items-center rounded-lg border-2 border-line bg-soft px-2 py-1 font-bold">{k}</kbd></dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
    </dialog>
  );
}
