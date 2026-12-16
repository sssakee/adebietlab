"use server";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { sql } from "@/lib/db";
import { buildQuiz, DAILY } from "@/lib/quiz";
import { addPoints, dayBefore, quizWorks, today } from "@/lib/queries";

export type QuizResult = { score: number; total: number; gained: number; answers: number[] } | { error: string };

/** Rebuilds the quiz from its seed and checks the answers here: the browser never sees the key. */
export async function submitQuiz(key: string, seed: string, picks: number[]): Promise<QuizResult> {
  const u = await requireRole("student");
  const d = await today();
  // The seed is the day the quiz was opened; one started just before midnight still counts.
  if (seed !== d && seed !== dayBefore(d, 1)) return { error: "Викторина ескірді. Бетті жаңартып, қайта баста." };
  const qs = buildQuiz(await quizWorks(), key, seed, u.grade);
  if (!qs.length || !Array.isArray(picks) || picks.length !== qs.length) return { error: "Жауаптар толық емес." };
  const score = qs.filter((q, i) => picks[i] === q.answer).length;
  const quiz = key === DAILY ? `${DAILY}:${seed}` : key;
  const [prev] = await sql<{ best: number }[]>`select best from quiz_results where student_id = ${u.id} and quiz = ${quiz}`;
  await sql`insert into quiz_results (student_id, quiz, best, total) values (${u.id}, ${quiz}, ${score}, ${qs.length})
    on conflict (student_id, quiz) do update set best = greatest(quiz_results.best, excluded.best), total = excluded.total, updated_at = now()`;
  // A point for each answer above the previous best: replaying the same quiz pays nothing more.
  const gained = Math.max(0, score - (prev?.best ?? 0));
  await addPoints(u.id, gained, `quiz:${quiz}`);
  revalidatePath("/oqushy", "layout");
  return { score, total: qs.length, gained, answers: qs.map((q) => q.answer) };
}

// ---------- second chance: a missed question comes back a day later, once ----------

export type RedoItem = { key: string; seed: string; i: number };
export type RedoQuestion = RedoItem & { q: string; options: string[] };

const redoReason = (r: RedoItem) => `redo:${r.key}:${r.seed}:${r.i}`;

/** Missed questions from 1 to 7 days ago that were not retried yet. The browser keeps only their place. */
export async function redoQuestions(items: RedoItem[]): Promise<RedoQuestion[]> {
  const u = await requireRole("student");
  const d = await today();
  const ok = (x: RedoItem) =>
    typeof x?.key === "string" && /^\d{4}-\d{2}-\d{2}$/.test(String(x.seed)) && Number.isInteger(x.i) && x.i >= 0 && x.i < 5 &&
    x.seed < d && x.seed >= dayBefore(d, 7);
  const list = (Array.isArray(items) ? items : []).filter(ok).slice(0, 10);
  if (!list.length) return [];
  const done = new Set(
    (await sql<{ reason: string }[]>`select reason from points_log where student_id = ${u.id} and reason = any(${list.map(redoReason)})`).map((r) => r.reason),
  );
  const works = await quizWorks();
  return list.flatMap((x) => {
    if (done.has(redoReason(x))) return [];
    const q = buildQuiz(works, x.key, x.seed, u.grade)[x.i];
    return q ? [{ ...x, q: q.q, options: q.options }] : [];
  });
}

export async function answerRedo(x: RedoItem, pick: number): Promise<{ ok: boolean; answer: number } | { error: string }> {
  const u = await requireRole("student");
  const [q] = await redoQuestions([x]);
  if (!q) return { error: "Бұл сұраққа екінші мүмкіндік пайдаланылды не мерзімі өтті." };
  const right = buildQuiz(await quizWorks(), x.key, x.seed, u.grade)[x.i].answer;
  const ok = pick === right;
  // One try: the row is written either way, a right answer brings one discovery.
  await sql`insert into points_log (student_id, points, reason) values (${u.id}, ${ok ? 1 : 0}, ${redoReason(x)})`;
  if (ok) await sql`update profiles set points = points + 1 where id = ${u.id}`;
  revalidatePath("/oqushy", "layout");
  return { ok, answer: right };
}
