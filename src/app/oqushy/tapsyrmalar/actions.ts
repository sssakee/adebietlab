"use server";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { aiGrade } from "@/lib/ai-grade";
import { checkMessage } from "@/lib/safety";
import { sql } from "@/lib/db";
import { seesAssignment } from "@/lib/queries";
import { AiError, generateJson, isMock } from "@/lib/ai";
import { MistakeSchema, ThinkSchema } from "@/lib/ai/schemas";
import { THINK_SYSTEM, thinkUser } from "@/lib/ai/prompts/studio";
import { readFile } from "@/lib/ocr";
import { MISTAKE_SYSTEM, mistakeUser } from "@/lib/ai/prompts/mistake";
import { mockMistake, mockThink } from "@/lib/ai/mock";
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

export type ThinkResult = { steps: string[] } | { error: string };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * «Ойлан»: opens hint steps one by one (direction → where in the text → half a model). The three
 * steps are made once per task and kept; each step a student opens costs 2 of the
 * assignment's points, counted at submission. Not after submitting, and not where AI help is off.
 */
export async function thinkHint(assignmentId: string, taskId: string, step: number): Promise<ThinkResult> {
  const u = await requireRole("student");
  const n = Math.min(3, Math.max(1, Math.round(Number(step)) || 1));
  if (!UUID.test(assignmentId) || !UUID.test(taskId)) return { error: "Тапсырма табылмады." };
  const [t] = await sql<(DbTask & { material: string; ai_mode: string; done: boolean })[]>`
    select t.id, t.type, t.prompt, t.options, t.answer_key, t.criteria, t.points, t.source_ref, ts.material_text as material, a.ai_mode,
      exists (select 1 from submissions s where s.assignment_id = a.id and s.student_id = ${u.id}) as done
    from assignments a join task_sets ts on ts.id = a.set_id join tasks t on t.set_id = ts.id
    where a.id = ${assignmentId} and t.id = ${taskId} and a.class_id = ${u.class_id} and ${seesAssignment(u.id)}`;
  if (!t) return { error: "Тапсырма табылмады." };
  if (t.done) return { error: "Жұмыс тапсырылды." };
  if (t.ai_mode === "off") return { error: "Бұл тапсырмада мұғалім ЖИ көмегін өшірген." };

  let [kept] = await sql<{ steps: string[] }[]>`select steps from task_hints where task_id = ${t.id}`;
  if (!kept) {
    if ((await aiUsedToday(u.id)) >= STUDENT_LIMIT) return { error: `Бүгінгі ${STUDENT_LIMIT} ЖИ сұрағының шегі бітті.` };
    try {
      const p = { prompt: t.prompt, type: t.type, options: t.options, key: formatAnswer(t, t.answer_key), criteria: t.criteria, source: t.source_ref, material: t.material.slice(0, 4000) };
      const r = isMock() ? { data: mockThink(p), usage: undefined } : await generateJson(THINK_SYSTEM, thinkUser(p), ThinkSchema);
      await logAiRequest(u.id, r.usage);
      await sql`insert into task_hints (task_id, steps) values (${t.id}, ${sql.json(r.data.steps)}) on conflict do nothing`;
      kept = { steps: r.data.steps };
    } catch (e) {
      console.error(e);
      return { error: e instanceof AiError ? e.userMessage : "Кеңес жасалмады. Сәлден кейін қайта көр." };
    }
  }
  const [h] = await sql<{ steps: number }[]>`insert into hint_steps (student_id, task_id, steps) values (${u.id}, ${t.id}, ${n})
    on conflict (student_id, task_id) do update set steps = greatest(hint_steps.steps, excluded.steps) returning steps`;
  await sql`insert into ai_hints values (${assignmentId}, ${u.id}) on conflict do nothing`;
  return { steps: kept.steps.slice(0, h.steps) };
}

/** Дәптер суреті: the AI copies a handwritten answer off a photo, the student checks it before submitting. */
export async function readNotebook(f: FormData): Promise<{ text: string } | { error: string }> {
  const u = await requireRole("student");
  const file = f.get("photo");
  if (!(file instanceof File) || !file.size) return { error: "Суретті таңда." };
  if ((await aiUsedToday(u.id)) >= STUDENT_LIMIT) return { error: `Бүгінгі ${STUDENT_LIMIT} ЖИ сұрағының шегі бітті. Жауабыңды қолмен тер.` };
  try {
    const r = await readFile(file, "notebook");
    await logAiRequest(u.id, r.usage);
    if (!r.text) return { error: "Суреттен мәтін оқылмады. Жарықта, тік түсіріп көр." };
    return { text: r.text.slice(0, 4000) };
  } catch (e) {
    console.error(e);
    return { error: e instanceof AiError ? e.userMessage : "Сурет оқылмады. Қайта көр." };
  }
}
