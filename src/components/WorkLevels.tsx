"use client";
import { useState, useTransition } from "react";
import { BookOpenCheck, Layers, LoaderCircle, Sprout } from "lucide-react";
import { workAi, type WorkAi } from "@/app/oqushy/studio/actions";
import { playSfx } from "./Sfx";

/** «Қарапайым / тереңірек» summary and a three-question check under the work's description. */
export function WorkLevels({ slug }: { slug: string }) {
  const [res, setRes] = useState<Partial<Record<WorkAi["kind"], WorkAi>>>({});
  const [show, setShow] = useState<WorkAi["kind"] | null>(null);
  const [error, setError] = useState("");
  const [picks, setPicks] = useState<number[]>([]);
  const [pending, start] = useTransition();

  const open = (kind: WorkAi["kind"]) => {
    setShow(kind);
    setError("");
    if (res[kind]) return;
    start(async () => {
      const r = await workAi(slug, kind);
      if ("error" in r) return setError(r.error);
      setRes((x) => ({ ...x, [kind]: r.data }));
    });
  };
  const cur = show ? res[show] : undefined;
  const BTN = [
    { kind: "simple", label: "Қарапайымырақ", icon: Sprout },
    { kind: "deep", label: "Тереңірек", icon: Layers },
    { kind: "check", label: "Түсінгенімді тексер", icon: BookOpenCheck },
  ] as const;

  return (
    <div className="mt-4 flex flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        {BTN.map((b) => (
          <button key={b.kind} type="button" aria-pressed={show === b.kind} className="chip min-h-10 gap-1.5 px-4 text-sm" onClick={() => open(b.kind)}>
            <b.icon className="size-4" aria-hidden="true" /> {b.label}
          </button>
        ))}
        {pending && <LoaderCircle className="size-5 animate-spin self-center text-primary" aria-label="ЖИ жазып жатыр" />}
      </div>
      {error && show && <p role="alert" className="text-sm font-bold text-red-ink">{error}</p>}
      {cur && cur.kind !== "check" && <p className="rise rounded-2xl bg-soft p-4 leading-relaxed" aria-live="polite">{cur.text}</p>}
      {cur && cur.kind === "check" && (
        <ol className="rise flex flex-col gap-4 rounded-2xl bg-soft p-4" aria-live="polite">
          {cur.questions.map((q, i) => (
            <li key={i}>
              <p className="mb-2 font-bold">{i + 1}. {q.q}</p>
              <div className="grid gap-2 sm:grid-cols-2">
                {q.options.map((o, k) => {
                  const picked = picks[i] !== undefined;
                  return (
                    <button
                      key={k}
                      type="button"
                      disabled={picked}
                      className={`chip min-h-11 justify-start text-left text-sm ${picked && k === q.answer ? "border-green! bg-green-soft!" : picked && k === picks[i] ? "border-red! bg-red-soft!" : ""}`}
                      onClick={() => (setPicks((p) => Object.assign([...p], { [i]: k })), playSfx(k === q.answer))}
                    >
                      {o}
                    </button>
                  );
                })}
              </div>
            </li>
          ))}
          {picks.filter((p) => p !== undefined).length === cur.questions.length && (
            <p role="status" className="font-bold">
              Дұрыс: {cur.questions.filter((q, i) => picks[i] === q.answer).length} / {cur.questions.length}
            </p>
          )}
        </ol>
      )}
    </div>
  );
}
