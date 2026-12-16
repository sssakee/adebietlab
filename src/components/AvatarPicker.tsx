"use client";
import { useState, useTransition } from "react";
import { Lock } from "lucide-react";
import { COLORS, SLOTS, unlocked, type Look, type Slot } from "@/lib/avatar";
import { saveAvatar } from "@/app/oqushy/actions";
import { Avatar } from "./Avatar";
import { sfx } from "./Sfx";

/** Dress the figure: every item shows its price in points; locked ones show what is left to earn. */
export function AvatarPicker({ initial, points }: { initial: Look; points: number }) {
  const [look, setLook] = useState(initial);
  const [msg, setMsg] = useState("");
  const [pending, start] = useTransition();
  const changed = JSON.stringify(look) !== JSON.stringify(initial);
  return (
    <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
      <div className="card flex flex-col items-center gap-4 lg:sticky lg:top-4 lg:self-start">
        <Avatar look={look} size={240} />
        <button
          type="button"
          className="btn-primary h-12 w-full"
          disabled={pending || !changed}
          onClick={() => start(async () => (await saveAvatar(look), sfx.ok(), setMsg("✓ Бейнең сақталды")))}
        >
          Сақтау
        </button>
        <p role="status" className="text-sm font-bold text-green-ink empty:hidden">{msg}</p>
      </div>
      <div className="flex flex-col gap-5">
        {(Object.keys(SLOTS) as Slot[]).map((slot) => (
          <fieldset key={slot} className="card">
            <legend className="sr-only">{SLOTS[slot].label}</legend>
            <h2 className="mb-3 text-lg font-bold" aria-hidden="true">{SLOTS[slot].label}</h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {SLOTS[slot].items.map(([id, name, min]) => {
                const open = unlocked(slot, id, points);
                const on = look[slot] === id;
                return (
                  <button
                    key={id}
                    type="button"
                    disabled={!open}
                    aria-pressed={on}
                    onClick={() => (setLook({ ...look, [slot]: id }), setMsg(""), sfx.tap())}
                    className={`flex flex-col items-center gap-1 rounded-2xl border-2 p-2 text-sm font-bold ${on ? "border-primary bg-accent-soft" : "border-line"} ${open ? "hover:border-primary" : "opacity-60"}`}
                  >
                    <Avatar look={{ ...look, [slot]: id }} size={72} label={name} />
                    {name}
                    {!open && (
                      <span className="flex items-center gap-1 text-xs text-muted">
                        <Lock className="size-3" aria-hidden="true" /> {min} ұпай
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </fieldset>
        ))}
        <fieldset className="card">
          <legend className="sr-only">Түсі</legend>
          <h2 className="mb-3 text-lg font-bold" aria-hidden="true">Түсі</h2>
          <div className="flex flex-wrap gap-3">
            {COLORS.map(([id, name, css]) => (
              <button key={id} type="button" aria-pressed={look.color === id} onClick={() => (setLook({ ...look, color: id }), setMsg(""))} className={`chip gap-2 ${look.color === id ? "border-primary-edge! bg-primary! text-on-color!" : ""}`}>
                <span className="size-5 rounded-full" style={{ background: css }} aria-hidden="true" /> {name}
              </button>
            ))}
          </div>
        </fieldset>
      </div>
    </div>
  );
}
