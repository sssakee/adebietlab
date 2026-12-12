"use client";
import { useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";

/**
 * One task at a time, for a student the teacher marked as inclusive. Every step stays in the form (hidden),
 * so all answers are sent; an empty required field opens its own step instead of failing silently.
 */
export function StepByStep({ steps, footer }: { steps: ReactNode[]; footer: ReactNode }) {
  const [cur, setCur] = useState(0);
  const last = cur === steps.length - 1;
  return (
    <div
      className="flex flex-col gap-6"
      onInvalidCapture={(e) => {
        // The browser fires "invalid" on every empty field; open the step of the first one and point at it.
        const first = (e.target as HTMLInputElement).form?.querySelector<HTMLInputElement>("input:invalid, select:invalid, textarea:invalid");
        const step = first?.closest<HTMLElement>("[data-step]");
        if (!first || !step?.hidden) return;
        setCur(Number(step.dataset.step));
        requestAnimationFrame(() => first.reportValidity());
      }}
    >
      <div>
        <p className="num text-sm font-bold text-muted" aria-live="polite">Тапсырма {cur + 1} / {steps.length}</p>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-soft" aria-hidden="true">
          <div className="h-full rounded-full bg-primary" style={{ width: `${((cur + 1) / steps.length) * 100}%` }} />
        </div>
      </div>
      {steps.map((s, i) => (
        <div key={i} data-step={i} hidden={i !== cur}>
          {s}
        </div>
      ))}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
        <button type="button" className="btn-ghost h-14 px-6" disabled={cur === 0} onClick={() => setCur(cur - 1)}>
          <ArrowLeft className="size-5" aria-hidden="true" /> Артқа
        </button>
        {last ? footer : (
          <button type="button" className="btn-primary h-14 px-8" onClick={() => setCur(cur + 1)}>
            Келесі <ArrowRight className="size-5" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}
