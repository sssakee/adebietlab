"use client";
import { useState, useTransition } from "react";
import { HelpCircle, LoaderCircle } from "lucide-react";
import { explainMistake, type WhyResult } from "@/app/oqushy/tapsyrmalar/actions";

/** «Неге қате?» under a missed closed task: the AI explains the key in two or three sentences. */
export function WhyWrong({ assignmentId, taskId }: { assignmentId: string; taskId: string }) {
  const [res, setRes] = useState<WhyResult>();
  const [pending, start] = useTransition();
  if (res && "text" in res)
    return (
      <p className="pop mt-2 rounded-xl bg-surface p-3 text-sm" aria-live="polite">
        <b>Неге?</b> {res.text}
      </p>
    );
  return (
    <div className="mt-2" aria-live="polite">
      <button type="button" className="chip gap-1.5 text-sm" disabled={pending} onClick={() => start(async () => setRes(await explainMistake(assignmentId, taskId)))}>
        {pending ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : <HelpCircle className="size-4" aria-hidden="true" />}
        Неге қате?
      </button>
      {res && "error" in res && <p role="alert" className="mt-1 text-sm text-red-ink">{res.error}</p>}
    </div>
  );
}
