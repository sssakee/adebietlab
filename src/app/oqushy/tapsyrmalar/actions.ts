"use server";
import { requireRole } from "@/lib/auth";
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
