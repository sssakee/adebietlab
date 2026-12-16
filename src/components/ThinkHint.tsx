"use client";
import { useState, useTransition } from "react";
import { Lightbulb, LoaderCircle } from "lucide-react";
import { thinkHint } from "@/app/oqushy/tapsyrmalar/actions";
import { sfx } from "./Sfx";

const STEP = ["Бағыт", "Мәтіннің қай жері", "Жартылай үлгі"];

/** «Ойлан»: up to three hint steps for one task, each a little closer to the answer and 2 points dearer. */
export function ThinkHint({ assignmentId, taskId }: { assignmentId: string; taskId: string }) {
  const [steps, setSteps] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const open = () =>
    start(async () => {
      setError("");
      const r = await thinkHint(assignmentId, taskId, steps.length + 1);
      if ("error" in r) return setError(r.error);
      setSteps(r.steps);
      sfx.step();
    });
  return (
    <div className="mb-3 flex flex-col gap-2">
      {steps.map((s, i) => (
        <p key={i} className="rise rounded-2xl bg-gold-soft px-4 py-3 text-sm">
          <b>{i + 1}. {STEP[i]}.</b> {s}
        </p>
      ))}
      {steps.length < 3 && (
        <button type="button" onClick={open} disabled={pending} className="flex items-center gap-1.5 self-start rounded-full px-1 text-sm font-bold text-primary hover:underline">
          {pending ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : <Lightbulb className="size-4" aria-hidden="true" />}
          {steps.length ? `Тағы ойлан: ${STEP[steps.length].toLowerCase()} (−2 ұпай)` : "Ойлан: кеңес (−2 ұпай)"}
        </button>
      )}
      {error && <p role="alert" className="text-sm font-bold text-red-ink">{error}</p>}
    </div>
  );
}
