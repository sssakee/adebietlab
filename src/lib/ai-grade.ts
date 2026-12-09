// The AI checks a submission: open answers get a score and a comment, the whole work gets one comment.
// Closed tasks are already scored by rules (grading.ts). The teacher only monitors and can change the grade.
import "server-only";
import { sql } from "./db";
import { AiError, generateJson, isMock } from "./ai";
import { logAiRequest } from "./ai-quota";
import { mockGrade } from "./ai/mock";
import { GradeSchema, type Task } from "./ai/schemas";
import { GRADE_INCLUSIVE, GRADE_SYSTEM, gradeUser } from "./ai/prompts/grade";
import { checkMessage } from "./safety";
import { formatAnswer } from "@/components/TaskFields";

/**
 * Grades a submission and marks it graded by the AI. Returns an error message for the teacher, or null.
 * The request is counted to the class teacher, not to the student's daily chat limit:
 * a student submits each assignment once, so this cannot run away.
 */
export async function aiGrade(subId: string): Promise<string | null> {
  const [s] = await sql<{ set_id: string; answers: Record<string, unknown>; auto_scores: Record<string, number>; grade: number; inclusive: boolean; teacher_id: string }[]>`
    select a.set_id, s.answers, s.auto_scores, ts.grade, ts.inclusive, c.teacher_id from submissions s
    join assignments a on a.id = s.assignment_id join task_sets ts on ts.id = a.set_id join classes c on c.id = a.class_id
    where s.id = ${subId}`;
  if (!s) return "Жұмыс табылмады.";
  const tasks = await sql<(Task & { id: string })[]>`select id, type, prompt, options, answer_key, criteria, points from tasks where set_id = ${s.set_id} order by position`;
  const items = tasks.map((t, i) => ({
    ...t,
    n: i + 1,
    answer: t.type === "open" ? String(s.answers[t.id] ?? "").trim() : formatAnswer({ ...t, source_ref: "" }, s.answers[t.id]),
    score: t.type === "open" ? null : (s.auto_scores[t.id] ?? 0),
  }));
  // Personal data or rude words never reach the AI: such a work waits for the teacher.
  if (items.some((t) => t.score === null && t.answer && !checkMessage(t.answer).ok)) return "Жауапта жеке дерек не орынсыз сөз бар, сондықтан ЖИ тексермеді. Өзіңіз бағалаңыз.";

  let grade;
  try {
    if (isMock()) grade = mockGrade(items);
    else {
      const r = await generateJson(GRADE_SYSTEM + (s.inclusive ? GRADE_INCLUSIVE : ""), gradeUser({ grade: s.grade, tasks: items }), GradeSchema);
      await logAiRequest(s.teacher_id, r.usage);
      grade = r.data;
    }
  } catch (e) {
    console.error(e);
    return e instanceof AiError ? e.userMessage : "ЖИ қатесі. Қайта көріңіз.";
  }

  const open = items.filter((t) => t.score === null);
  const byN = new Map(grade.tasks.map((g) => [g.n, g]));
  // An open task the AI skipped stays unscored: the teacher sees it, the student sees "being checked".
  if (open.some((t) => !byN.has(t.n))) return "ЖИ барлық ашық жауапты бағаламады. Қайта көріңіз не өзіңіз бағалаңыз.";
  const suggestions = Object.fromEntries(open.map((t) => [t.id, { suggested_score: Math.min(t.points, byN.get(t.n)!.score), feedback: byN.get(t.n)!.feedback }]));
  const scores = Object.fromEntries(Object.entries(suggestions).map(([id, v]) => [id, v.suggested_score]));
  await sql`update submissions set ai_suggestions = ${sql.json(suggestions)}, teacher_scores = ${sql.json(scores)},
    feedback = ${grade.summary.slice(0, 1000)}, status = 'graded', ai_graded = true where id = ${subId}`;
  return null;
}
