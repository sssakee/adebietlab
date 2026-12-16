"use server";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { aiGrade } from "@/lib/ai-grade";
import { checkMessage } from "@/lib/safety";
import { sql } from "@/lib/db";
import { seesAssignment } from "@/lib/queries";
import { AiError, generateJson, isMock } from "@/lib/ai";
import { MistakeSchema } from "@/lib/ai/schemas";
import { MISTAKE_SYSTEM, mistakeUser } from "@/lib/ai/prompts/mistake";
import { mockMistake } from "@/lib/ai/mock";
import { aiUsedToday, logAiRequest, STUDENT_LIMIT } from "@/lib/ai-quota";
import { formatAnswer, type DbTask } from "@/components/TaskFields";

export type WhyResult = { text: string } | { error: string };

/**
 * «Неге қате?»: explains a missed closed task from its key, criteria and source line only. The same
 * wrong answer to the same task is explained once and kept, so a class asking together costs one request.
 */
export async function explainMistake(assignmentId: string, taskId: string): Promise<WhyResult> {
  const u = await requireRole("student");
  const [row] = await sql<(DbTask & { answers: Record<string, unknown>; auto_scores: Record<string, number> })[]>`
    select t.id, t.type, t.prompt, t.options, t.answer_key, t.criteria, t.points, t.source_ref, s.answers, s.auto_scores
    from submissions s join assignments a on a.id = s.assignment_id join tasks t on t.set_id = a.set_id
    where s.assignment_id = ${assignmentId} and s.student_id = ${u.id} and t.id = ${taskId} and ${seesAssignment(u.id)}`;
  if (!row || row.type === "open") return { error: "Бұл тапсырмаға түсіндірме жоқ." };
  if ((row.auto_scores[row.id] ?? 0) >= row.points) return { error: "Бұл жауабың дұрыс." };
  const mine = formatAnswer(row, row.answers[row.id]);
  const right = formatAnswer(row, row.answer_key);

  const [known] = await sql<{ explanation: string }[]>`select explanation from mistake_notes where task_id = ${row.id} and answer = ${mine}`;
  if (known) return { text: known.explanation };
  if ((await aiUsedToday(u.id)) >= STUDENT_LIMIT) return { error: `Бүгінгі ${STUDENT_LIMIT} ЖИ сұрағының шегі бітті. Дұрыс жауап: «${right}».` };
  try {
    const p = { prompt: row.prompt, options: row.options, mine, right, criteria: row.criteria, source: row.source_ref };
    const r = isMock() ? { data: mockMistake(p), usage: undefined } : await generateJson(MISTAKE_SYSTEM, mistakeUser(p), MistakeSchema);
    await logAiRequest(u.id, r.usage);
    await sql`insert into mistake_notes (task_id, answer, explanation) values (${row.id}, ${mine}, ${r.data.explanation}) on conflict do nothing`;
    return { text: r.data.explanation };
  } catch (e) {
    console.error(e);
    return { error: e instanceof AiError ? e.userMessage : `Түсіндірме жасалмады. Дұрыс жауап: «${right}».` };
  }
}

export type ReviseResult = { before: number; after: number; feedback: string } | { error: string };

/**
 * Жақсарту циклі: after the AI feedback a student may rewrite one open answer once. The AI checks it
 * again; only that task's score and comment change, the old answer stays for the teacher to compare.
 */
export async function reviseAnswer(assignmentId: string, taskId: string, text: string): Promise<ReviseResult> {
  const u = await requireRole("student");
  const answer = String(text ?? "").trim().slice(0, 4000);
  if (answer.length < 10) return { error: "Жауабыңды толығырақ жаз." };
  const check = checkMessage(answer);
  if (!check.ok) return { error: check.message };
  const [s] = await sql<{ id: string; answers: Record<string, unknown>; teacher_scores: Record<string, number>; ai_suggestions: Record<string, { suggested_score: number; feedback: string }>; ai_graded: boolean; revisions: Record<string, unknown>; points: number; type: string }[]>`
    select s.id, s.answers, s.teacher_scores, s.ai_suggestions, s.ai_graded, s.revisions, t.points, t.type
    from submissions s join assignments a on a.id = s.assignment_id join tasks t on t.set_id = a.set_id
    where s.assignment_id = ${assignmentId} and s.student_id = ${u.id} and t.id = ${taskId} and ${seesAssignment(u.id)}`;
  if (!s || s.type !== "open") return { error: "Бұл тапсырманы қайта жазуға болмайды." };
  if (!s.ai_graded) return { error: "Жұмысыңды мұғалім бағалады: енді өзгертуге болмайды." };
  if (s.revisions[taskId]) return { error: "Бұл жауапты бір рет жақсарттың." };
  const before = s.teacher_scores[taskId] ?? 0;
  if (before >= s.points) return { error: "Бұл жауапқа толық балл алдың." };

  await sql`update submissions set answers = answers || ${sql.json({ [taskId]: answer })},
    revisions = revisions || ${sql.json({ [taskId]: { before: s.answers[taskId] ?? "", before_score: before } })} where id = ${s.id}`;
  const err = await aiGrade(s.id);
  const [n] = await sql<{ teacher_scores: Record<string, number>; ai_suggestions: Record<string, { suggested_score: number; feedback: string }> }[]>`
    select teacher_scores, ai_suggestions from submissions where id = ${s.id}`;
  // Other answers keep their earlier score and comment: only the rewritten one is graded anew.
  // A rewrite never costs points: the better of the two scores stays.
  const after = err ? before : Math.max(before, n.teacher_scores[taskId] ?? before);
  const sugg = { ...s.ai_suggestions, [taskId]: err ? s.ai_suggestions[taskId] : n.ai_suggestions[taskId] };
  const scores = { ...s.teacher_scores, [taskId]: after };
  await sql`update submissions set teacher_scores = ${sql.json(scores)}, ai_suggestions = ${sql.json(sugg)}, status = 'graded', ai_graded = true where id = ${s.id}`;
  revalidatePath(`/oqushy/tapsyrmalar/${assignmentId}`);
  revalidatePath("/mugalim", "layout");
  if (err) return { error: err };
  return { before, after, feedback: n.ai_suggestions[taskId]?.feedback ?? "" };
}
