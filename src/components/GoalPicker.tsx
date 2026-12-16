import { Compass } from "lucide-react";
import { setGoal } from "@/app/oqushy/actions";
import { GOALS, type Goal } from "@/lib/goals";
import { Submit } from "./Submit";

/** «Неге оқимын?»: three reasons; the chosen one is marked and can be changed any time. */
export function GoalPicker({ goal }: { goal: Goal | null }) {
  return (
    <section className={`card ${goal ? "" : "bg-gold-soft"}`} aria-labelledby="goal-q">
      <h2 id="goal-q" className="flex items-center gap-2 text-lg font-bold"><Compass className="size-5 text-primary" aria-hidden="true" /> Неге оқимын?</h2>
      <p className="mb-3 text-sm text-muted">{goal ? "Бір апталық миссия мен апталық кеңес осыған қарай таңдалады." : "Мақсатыңды таңда: миссиялар мен кеңестер соған бейімделеді."}</p>
      <div className="flex flex-wrap gap-2">
        {(Object.keys(GOALS) as Goal[]).map((k) => (
          <form key={k} action={setGoal.bind(null, k)}>
            <Submit className={`chip ${goal === k ? "border-primary-edge! bg-primary! text-on-color!" : ""}`} aria-pressed={goal === k}>{GOALS[k].label}</Submit>
          </form>
        ))}
      </div>
    </section>
  );
}
