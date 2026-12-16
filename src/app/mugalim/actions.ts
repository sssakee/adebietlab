"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import mammoth from "mammoth";
import { requireRole } from "@/lib/auth";
import { sql } from "@/lib/db";
import { randomInt } from "node:crypto";
import { hashSecret, joinCode } from "@/lib/password";
import { namedWork } from "@/lib/work-match";
import { AiError, generateJson, isMock, type Usage } from "@/lib/ai";
import { checkMessage } from "@/lib/safety";
import { formatAnswer, type DbTask } from "@/components/TaskFields";
import { RUBRIC_SYSTEM, rubricUser, CLUSTER_SYSTEM, DEFENSE_SYSTEM, HOOK_SYSTEM, LETTER_SYSTEM, MISCON_SYSTEM, REVIEW_SYSTEM, clusterUser, defenseUser, hookUser, letterUser, misconUser, reviewUser } from "@/lib/ai/prompts/studio";
import { rubricSchema, type RubricAi, ClustersSchema, LettersSchema, MisconceptionsSchema, QuestionsSchema, ReviewSchema, type Misconceptions, type Questions, type Review } from "@/lib/ai/schemas";
import { groupSkills, scored as scoredRows } from "@/lib/skills";
import { mark } from "@/lib/term";
import { dealClans, parseNames } from "@/lib/clans";
import { addPoints } from "@/lib/queries";
import { logAiRequest as logUsage } from "@/lib/ai-quota";
import { mockRubric, mockAdapt, mockClusters, mockDefense, mockGenerate, mockGroups, mockHook, mockLessonPlan, mockLetters, mockMisconceptions, mockReview } from "@/lib/ai/mock";
import { aiGrade } from "@/lib/ai-grade";
import { OCR_TYPES, readFile } from "@/lib/ocr";
import { FINAL_KINDS, GenerationSchema, GroupPlanSchema, LessonPlanSchema, SET_KINDS, TASK_TYPE_LABEL, type GroupPlan, type LessonPlan, TaskSchema, type FinalKind, type SetKind, type Task } from "@/lib/ai/schemas";
import { GENERATE_TASKS_SYSTEM, generateTasksUser } from "@/lib/ai/prompts/generate-tasks";
import { GROUPS_SYSTEM, groupsUser } from "@/lib/ai/prompts/groups";
import { KMZH_SYSTEM, kmzhUser } from "@/lib/ai/prompts/kmzh";

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
// An id from a form goes to Postgres only when it is a uuid: "" or junk would fail the cast (22P02) instead of saying what is missing.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const uuid = (v: string) => (UUID.test(v) ? v : null);

/** Throws unless the class belongs to this teacher. */
async function ownClass(teacherId: string, classId: string) {
  if (!uuid(classId)) throw new Error("not your class");
  const [c] = await sql`select id from classes where id = ${classId} and teacher_id = ${teacherId}`;
  if (!c) throw new Error("not your class");
}

async function ownSet(teacherId: string, setId: string) {
  if (!uuid(setId)) throw new Error("not your task set");
  const [s] = await sql`select id from task_sets where id = ${setId} and teacher_id = ${teacherId}`;
  if (!s) throw new Error("not your task set");
}

// ---------- classes ----------

export async function createClass(_: unknown, f: FormData) {
  const u = await requireRole("teacher");
  const name = str(f, "name").slice(0, 40);
  const grade = Number(f.get("grade"));
  if (!name || !(grade >= 5 && grade <= 11)) return { error: "Сынып атауы мен параллелін көрсетіңіз." };
  for (let i = 0; i < 5; i++) {
    const [c] = await sql`insert into classes (teacher_id, name, grade, join_code) values (${u.id}, ${name}, ${grade}, ${joinCode()})
      on conflict (join_code) do nothing returning id, join_code`;
    if (c) {
      revalidatePath("/mugalim", "layout");
      return { error: "", ok: `${name} сыныбы ашылды. Оқушыларға осы кодты беріңіз: ${c.join_code}` };
    }
  }
  return { error: "Код жасалмады, қайта көріңіз." };
}

// ---------- lab assignment (dashboard) ----------

export async function createLabAssignment(f: FormData) {
  const u = await requireRole("teacher");
  const classId = str(f, "class_id");
  await ownClass(u.id, classId);
  const tools = f.getAll("tools").map(String).filter((t) => ["olen", "char_map", "egerde", "zheli"].includes(t));
  const workId = uuid(str(f, "work_id"));
  const [w] = workId ? await sql<{ id: string; lab: Record<string, unknown> }[]>`select id, lab from works where id = ${workId}` : [];
  // Only tools the work actually has data for.
  const usable = tools.filter((t) => ({ olen: w?.lab.poem, char_map: w?.lab.characters, egerde: w?.lab.egerde, zheli: w?.lab.timeline })[t]);
  if (!w || !usable.length) redirect(`/mugalim?c=${classId}&err=tools`);
  await sql`insert into assignments (class_id, kind, work_id, lab_tools, due_at, ai_mode)
    values (${classId}, 'lab', ${w.id}, ${usable}, ${str(f, "due_at") || null}, ${str(f, "ai_mode") || "limited"})`;
  revalidatePath("/mugalim");
  redirect(`/mugalim?c=${classId}&ok=1`);
}

export async function gradeLabWork(labWorkId: string, classId: string, f: FormData) {
  const u = await requireRole("teacher");
  await ownClass(u.id, classId);
  const scores = [0, 1, 2].map((i) => Math.max(0, Math.min(2, Number(f.get(`k${i}`)) || 0)));
  await sql`update lab_works l set teacher_scores = ${scores}
    where l.id = ${labWorkId} and l.kind in ('egerde', 'soni', 'hat')
      and exists (select 1 from class_members m where m.student_id = l.student_id and m.class_id = ${classId})`;
  revalidatePath("/mugalim");
  redirect(`/mugalim?c=${classId}&g=${labWorkId}&graded=1`);
}

// ---------- task generation ----------

export type GenState = { error?: string; values?: Record<string, string>; material?: string } | undefined;
const keep = (f: FormData, keys: string[]) => Object.fromEntries(keys.map((k) => [k, str(f, k)]));
const GEN_FIELDS = ["text", "work_id", "method_id", "title", "objective", "grade", "level", "count", "kind", "inclusive", "final"];

// React 19 resets the form after an action, so a failed attempt hands the fields back;
// otherwise a teacher would lose a long pasted text to one AI timeout.
// A file input cannot be refilled, so the text read from a file comes back in the text field.
export async function generateTasks(s: GenState, f: FormData): Promise<GenState> {
  const r = await generate(s, f);
  if (!r) return r;
  const values = keep(f, GEN_FIELDS);
  if (r.material && !values.text && !uuid(values.work_id)) values.text = r.material;
  return { error: r.error, values };
}

type Material = { text: string; title: string; workId: string | null; note: string };
type Work = { id: string; title: string; author: string; summary: string; text: string | null };
const fromWork = (w: Work, note = ""): Material => ({ text: [`${w.author}, «${w.title}».`, w.summary, w.text ?? ""].filter(Boolean).join("\n\n"), title: `«${w.title}»`, workId: w.id, note });

/** Material in this order: file, pasted text, a library work, or a library work the title names ("Абай, «Қыс»"). */
async function materialFrom(f: FormData, teacherId: string): Promise<Material> {
  const file = f.get("file");
  if (file instanceof File && file.size > 0) {
    if (file.size > 10 * 1024 * 1024) throw new AiError("Файл 10 МБ-тан аспауы керек.");
    const name = file.name.toLowerCase();
    const buf = Buffer.from(await file.arrayBuffer());
    let text: string;
    if (name.endsWith(".txt")) text = buf.toString("utf8");
    else if (name.endsWith(".docx")) {
      try {
        text = (await mammoth.extractRawText({ buffer: buf })).value;
      } catch {
        throw new AiError("DOCX файлы ашылмады. Оны Word-та қайта сақтап көріңіз немесе мәтінін көшіріп қойыңыз.");
      }
    } else if (OCR_TYPES[file.type]) {
      // A textbook page photo or a PDF: the AI copies the text off the page first, then makes tasks from it.
      const r = await readFile(file, "page");
      await logUsage(teacherId, r.usage);
      if (r.text.length < 30) throw new AiError("Файлдан мәтін оқылмады. Айқынырақ сурет жүктеңіз не мәтінін көшіріп қойыңыз.");
      return { text: r.text, title: file.name.replace(/\.\w+$/, ""), workId: null, note: "Материал файлдан ЖИ арқылы оқылды: тапсырмаларды мәтінмен салыстырып шығыңыз." };
    } else throw new AiError("TXT, DOCX, PDF не сурет (JPG, PNG) файлын жүктеңіз. DOC болса, Word-та DOCX етіп сақтаңыз.");
    return { text, title: file.name.replace(/\.(txt|docx)$/i, ""), workId: null, note: "" };
  }
  const pasted = str(f, "text");
  if (pasted) return { text: pasted, title: str(f, "title") || pasted.slice(0, 40), workId: null, note: "" };
  const workId = uuid(str(f, "work_id"));
  const [w] = workId ? await sql<Work[]>`select id, title, author, summary, text from works where id = ${workId}` : [];
  if (w) return fromWork(w);
  // Only a title and an objective: if they name one library work (its title and its author), take that work.
  const title = str(f, "title"), objective = str(f, "objective");
  if (title || objective) {
    const hit = namedWork(`${title} ${objective}`, await sql<Work[]>`select id, title, author, summary, text from works`);
    if (hit) return fromWork(hit, `Материал берілмеді, сондықтан атауына қарап кітапханадағы ${hit.author}, «${hit.title}» алынды.`);
  }
  throw new AiError("Материал берілмеді. Файл жүктеңіз, мәтін қойыңыз немесе кітапханадан шығарма таңдаңыз: ЖИ тапсырманы тек берілген мәтінге сүйеніп жасайды, атауы мен оқу мақсаты жеткіліксіз.");
}

/** The teacher's message for a failed generation; an unexpected error carries its code, so a screenshot is enough to find it in the logs. */
function failure(e: unknown) {
  console.error("task generation failed", e);
  if (e instanceof AiError) return e.userMessage;
  const code = (e as { code?: string })?.code ?? (e instanceof Error ? e.name : "unknown");
  return `Күтпеген қате шықты (код: ${String(code).slice(0, 40)}). Қайта көріңіз.`;
}

type Method = { id: string; slug: string; name: string; description: string; instructions: string; example: string };
type GenParams = { method: Method; grade: number; level: string; count: number; objective: string; kind: SetKind; inclusive: boolean; final: FinalKind; material: string; workId: string | null; title: string; parentId: string | null; note?: string };

/** Asks the AI (or the demo rules) for tasks and saves them as a draft set. Returns the set id or a message. */
async function createSet(teacherId: string, p: GenParams): Promise<{ id: string } | { error: string }> {
  let gen;
  if (isMock()) gen = mockAdapt(mockGenerate({ methodSlug: p.method.slug, material: p.material, count: p.count, level: p.level }), p);
  else {
    const method = { ...p.method, instructions: p.method.example ? `${p.method.instructions}\nМұғалімнің мысал тапсырмасы (осы үлгіде жаса): ${p.method.example}` : p.method.instructions };
    const r = await generateJson(GENERATE_TASKS_SYSTEM, generateTasksUser({ ...p, method }), GenerationSchema);
    await logUsage(teacherId, r.usage);
    gen = r.data;
  }
  if (gen.insufficient_material && !gen.tasks.length) return { error: `ЖИ: материал жеткіліксіз. ${gen.note}` };
  const id = await sql.begin(async (tx) => {
    const [s] = await tx`insert into task_sets (teacher_id, method_id, work_id, title, material_text, grade, objective, level, ai_note, kind, inclusive, parent_id)
      values (${teacherId}, ${p.method.id}, ${p.workId}, ${p.title.slice(0, 120)}, ${p.material}, ${p.grade}, ${p.objective}, ${p.level}, ${[p.note, gen.note].filter(Boolean).join(" ")}, ${p.kind}, ${p.inclusive}, ${p.parentId}) returning id`;
    for (const [i, t] of gen.tasks.entries())
      await tx`insert into tasks (set_id, position, type, prompt, options, answer_key, criteria, points, source_ref)
        values (${s.id}, ${i}, ${t.type}, ${t.prompt}, ${tx.json(t.options)}, ${tx.json(t.answer_key)}, ${t.criteria}, ${t.points}, ${t.source_ref})`;
    return s.id as string;
  });
  return { id };
}

async function generate(_: GenState, f: FormData): Promise<GenState> {
  const u = await requireRole("teacher");
  const methodId = uuid(str(f, "method_id"));
  const [method] = methodId ? await sql<Method[]>`select * from methods where id = ${methodId} and (owner_id is null or owner_id = ${u.id})` : [];
  if (!method) return { error: "Әдісті таңдаңыз." };
  let r;
  let material = "";
  try {
    const m = await materialFrom(f, u.id);
    material = m.text.replace(/\r/g, "").replace(/\u0000/g, "").trim().slice(0, 30_000);
    if (material.length < 30)
      return { error: m.workId ? "Бұл шығарманың мәтіні кітапханада жоқ. Сабаққа керек үзіндіні «мәтінді қойыңыз» өрісіне қойыңыз." : "Материал тым қысқа. Кемінде бірнеше сөйлем керек.", material: m.workId ? "" : material };
    r = await createSet(u.id, {
      method,
      grade: Math.min(11, Math.max(5, Math.round(Number(f.get("grade"))) || 7)),
      level: ["A", "B", "C"].includes(str(f, "level")) ? str(f, "level") : "B",
      count: Math.min(10, Math.max(1, Math.round(Number(f.get("count"))) || 5)),
      objective: str(f, "objective").slice(0, 300),
      kind: SET_KINDS.find((k) => k === str(f, "kind")) ?? "lesson",
      inclusive: f.get("inclusive") === "on",
      final: FINAL_KINDS.find((k) => k === str(f, "final")) ?? "auto",
      material,
      workId: m.workId,
      title: str(f, "title") || m.title,
      parentId: null,
      note: m.note,
    });
  } catch (e) {
    return { error: failure(e), material };
  }
  if ("error" in r) return { ...r, material };
  redirect(`/mugalim/bank/${r.id}`);
}

/** The inclusive version of a set: same material, objective and kind, linked to it, made as a draft to check. */
export async function makeInclusive(setId: string) {
  const u = await requireRole("teacher");
  await ownSet(u.id, setId);
  const [s] = await sql<{ title: string; material_text: string; grade: number; level: string; objective: string; kind: SetKind; work_id: string | null; n: number; method: Method; has: boolean }[]>`
    select ts.title, ts.material_text, ts.grade, ts.level, ts.objective, ts.kind, ts.work_id, to_jsonb(m) as method,
      (select count(*)::int from tasks where set_id = ts.id) as n,
      exists (select 1 from task_sets c where c.parent_id = ts.id) as has
    from task_sets ts join methods m on m.id = ts.method_id
    where ts.id = ${setId} and ts.teacher_id = ${u.id} and ts.parent_id is null and not ts.inclusive`;
  if (!s) throw new Error("not your task set");
  if (s.has) redirect(`/mugalim/bank/${setId}`);
  let r;
  try {
    r = await createSet(u.id, { method: s.method, grade: s.grade, level: s.level, count: Math.min(10, Math.max(1, s.n)), objective: s.objective, kind: s.kind, inclusive: true, final: "auto", material: s.material_text, workId: s.work_id, title: s.title, parentId: setId });
  } catch (e) {
    r = { error: failure(e) };
  }
  revalidatePath("/mugalim/bank", "layout");
  if ("error" in r) redirect(`/mugalim/bank/${setId}?err=${encodeURIComponent(r.error)}`);
  redirect(`/mugalim/bank/${r.id}?new=1`);
}

/** A set that no class has received yet can be deleted (its inclusive version goes with it). */
export async function deleteSet(setId: string) {
  const u = await requireRole("teacher");
  await ownSet(u.id, setId);
  const del = await sql`delete from task_sets ts where ts.id = ${setId}
    and not exists (select 1 from assignments a join task_sets x on x.id = a.set_id where x.id = ts.id or x.parent_id = ts.id)`;
  revalidatePath("/mugalim/bank", "layout");
  redirect(del.count ? "/mugalim/bank?deleted=1" : `/mugalim/bank/${setId}?err=${encodeURIComponent("Бұл жинақ сыныпқа берілген, оны жоюға болмайды.")}`);
}

/** Marks a student as needing the inclusive version; only the teacher sees this mark. */
export async function setInclusive(classId: string, studentId: string, on: boolean) {
  const u = await requireRole("teacher");
  await ownClass(u.id, classId);
  await sql`update class_members set inclusive = ${on} where class_id = ${classId} and student_id = ${studentId}`;
  revalidatePath("/mugalim", "layout");
}

// ---------- teacher's own method ----------

export async function createMethod(_: unknown, f: FormData) {
  const u = await requireRole("teacher");
  const name = str(f, "name").slice(0, 80);
  const description = str(f, "description").slice(0, 300);
  const example = str(f, "example").slice(0, 1000);
  if (name.length < 3 || description.length < 10) return { error: "Атауын және сипаттамасын толық жазыңыз.", values: keep(f, ["name", "description", "example"]) };
  await sql`insert into methods (slug, name, description, instructions, example, owner_id)
    values (${"own-" + crypto.randomUUID().slice(0, 8)}, ${name}, ${description}, ${description}, ${example}, ${u.id})`;
  revalidatePath("/mugalim/zhasau", "layout");
  return { error: "", ok: true };
}

// ---------- review & approve ----------

const TASK_KEYS = ["type", "prompt", "options", "answer_key", "criteria", "points", "source_ref"];

/** Edit form posts the whole task; options one per line; answer key as JSON. */
export async function updateTask(setId: string, taskId: string, _: unknown, f: FormData) {
  const u = await requireRole("teacher");
  await ownSet(u.id, setId);
  let answerKey: unknown;
  try {
    answerKey = JSON.parse(str(f, "answer_key") || "null");
  } catch {
    return { error: "Дұрыс жауап JSON пішімінде болуы керек, мысалы 1 немесе [\"сөз\"].", values: keep(f, TASK_KEYS) };
  }
  const parsed = TaskSchema.safeParse({
    type: str(f, "type"),
    prompt: str(f, "prompt"),
    options: str(f, "options").split("\n").map((s) => s.trim()).filter(Boolean),
    answer_key: answerKey,
    criteria: str(f, "criteria"),
    points: Number(f.get("points")),
    source_ref: str(f, "source_ref"),
  });
  if (!parsed.success) return { error: parsed.error.issues.map((i) => i.message).join("; "), values: keep(f, TASK_KEYS) };
  const t: Task = parsed.data;
  await sql`update tasks set type = ${t.type}, prompt = ${t.prompt}, options = ${sql.json(t.options)}, answer_key = ${sql.json(t.answer_key)},
    criteria = ${t.criteria}, points = ${t.points}, source_ref = ${t.source_ref}
    where id = ${taskId} and set_id = ${setId}`;
  revalidatePath(`/mugalim/bank/${setId}`);
  return { error: "", saved: Date.now() };
}

export async function deleteTask(setId: string, taskId: string) {
  const u = await requireRole("teacher");
  await ownSet(u.id, setId);
  if (!uuid(taskId)) return;
  const [t] = await sql`delete from tasks where id = ${taskId} and set_id = ${setId} and (select status from task_sets where id = ${setId}) = 'draft' returning *`;
  if (t) await keepForUndo(u.id, "tasks", t, String(t.prompt));
  revalidatePath(`/mugalim/bank/${setId}`);
}

// ---------- «Қайтару» ----------

async function keepForUndo(teacherId: string, tbl: "tasks" | "class_notes", row: object, label: string) {
  await sql`delete from undo_log where created_at < now() - interval '1 day'`;
  await sql`insert into undo_log (teacher_id, tbl, data, label) values (${teacherId}, ${tbl}, ${sql.json(row as never)}, ${label.slice(0, 80)})`;
}

/** Puts a deleted task or note back as it was (same id and position). A task only while its set is still a draft. */
export async function undoDelete(undoId: string) {
  const u = await requireRole("teacher");
  if (!uuid(undoId)) return;
  const [x] = await sql<{ tbl: "tasks" | "class_notes"; data: Record<string, unknown> }[]>`select tbl, data from undo_log where id = ${undoId} and teacher_id = ${u.id}`;
  if (!x) return;
  if (x.tbl === "tasks") {
    await ownSet(u.id, String(x.data.set_id));
    await sql`insert into tasks select * from jsonb_populate_record(null::tasks, ${sql.json(x.data as never)})
      where (select status from task_sets where id = ${String(x.data.set_id)}) = 'draft' on conflict do nothing`;
    revalidatePath(`/mugalim/bank/${x.data.set_id}`);
  } else {
    await ownClass(u.id, String(x.data.class_id));
    await sql`insert into class_notes select * from jsonb_populate_record(null::class_notes, ${sql.json(x.data as never)}) on conflict do nothing`;
    revalidatePath("/mugalim/synyptar");
    revalidatePath("/oqushy");
  }
  await sql`delete from undo_log where id = ${undoId}`;
}

export async function approveSet(setId: string) {
  const u = await requireRole("teacher");
  await ownSet(u.id, setId);
  await sql`update task_sets set status = 'approved' where id = ${setId} and exists (select 1 from tasks where set_id = ${setId})`;
  revalidatePath(`/mugalim/bank/${setId}`);
}

export async function assignSet(setId: string, f: FormData) {
  const u = await requireRole("teacher");
  await ownSet(u.id, setId);
  // One set can go to several classes at once (7А, 7Ә, 7Б).
  const classIds = [...new Set(f.getAll("class_id").map(String))];
  if (!classIds.length) return;
  for (const c of classIds) await ownClass(u.id, c);
  const [s] = await sql<{ status: string; parent_id: string | null; child: string | null }[]>`
    select status, parent_id, (select id from task_sets c where c.parent_id = ts.id and c.status = 'approved' limit 1) as child
    from task_sets ts where id = ${setId}`;
  if (s.status !== "approved" || s.parent_id) return; // students never see unapproved tasks; a version goes out with its main set
  const mode = ["off", "limited", "full"].includes(str(f, "ai_mode")) ? str(f, "ai_mode") : "limited";
  const due = str(f, "due_at") || null;
  // Scheduled: the assignment appears for students at this moment (Almaty time), not at once.
  const opens = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(str(f, "opens_at")) ? `${str(f, "opens_at")}:00+05:00` : null;
  await sql.begin(async (tx) => {
    for (const classId of classIds) {
      const [{ n }] = await tx<{ n: number }[]>`select count(*)::int as n from class_members where class_id = ${classId} and inclusive`;
      // With an approved inclusive version and marked students: they get the version, everyone else the main set.
      const split = s.child && n > 0;
      await tx`insert into assignments (class_id, kind, set_id, due_at, ai_mode, audience, opens_at) values (${classId}, 'tasks', ${setId}, ${due}, ${mode}, ${split ? "regular" : "all"}, ${opens})`;
      if (split) await tx`insert into assignments (class_id, kind, set_id, due_at, ai_mode, audience, opens_at) values (${classId}, 'tasks', ${s.child}, ${due}, ${mode}, 'inclusive', ${opens})`;
    }
  });
  revalidatePath("/mugalim", "layout");
  redirect(`/mugalim/natizheler?c=${classIds[0]}`);
}

// ---------- grading open answers ----------

async function ownSubmission(teacherId: string, subId: string) {
  const [s] = await sql<{ id: string; set_id: string; answers: Record<string, unknown>; ai_suggestions: Record<string, unknown> }[]>`
    select s.id, a.set_id, s.answers, s.ai_suggestions from submissions s
    join assignments a on a.id = s.assignment_id join classes c on c.id = a.class_id
    where s.id = ${subId} and c.teacher_id = ${teacherId}`;
  if (!s) throw new Error("not your submission");
  return s;
}

/** Runs the AI check again (or for the first time, if it failed when the student submitted). */
export async function suggestScores(subId: string) {
  const u = await requireRole("teacher");
  await ownSubmission(u.id, subId);
  const err = await aiGrade(subId);
  revalidatePath("/mugalim/natizheler", "layout");
  if (err) redirect(`/mugalim/natizheler/${subId}?err=${encodeURIComponent(err)}`);
  redirect(`/mugalim/natizheler/${subId}?ai=1`);
}

export async function saveGrades(subId: string, f: FormData) {
  const u = await requireRole("teacher");
  const s = await ownSubmission(u.id, subId);
  const open = await sql<{ id: string; points: number }[]>`select id, points from tasks where set_id = ${s.set_id} and type = 'open'`;
  const scores = Object.fromEntries(open.map((t) => [t.id, Math.max(0, Math.min(t.points, Number(f.get(`s_${t.id}`)) || 0))]));
  await sql`update submissions set teacher_scores = ${sql.json(scores)}, feedback = ${str(f, "feedback").slice(0, 1000)}, status = 'graded', ai_graded = false, reviewed_at = now() where id = ${subId}`;
  revalidatePath("/mugalim/natizheler", "layout");
  redirect(`/mugalim/natizheler/${subId}?ok=1`);
}

/** A later deadline for the chosen students only; the others keep the assignment's own date. */
export async function extendDue(assignmentId: string, f: FormData) {
  const u = await requireRole("teacher");
  if (!uuid(assignmentId)) throw new Error("not your assignment");
  const [a] = await sql<{ class_id: string }[]>`select a.class_id from assignments a join classes c on c.id = a.class_id where a.id = ${assignmentId} and c.teacher_id = ${u.id}`;
  if (!a) throw new Error("not your assignment");
  const back = `/mugalim/natizheler?c=${a.class_id}&a=${assignmentId}`;
  const due = str(f, "due_at");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(due) || due < new Date().toISOString().slice(0, 10)) redirect(`${back}&err=${encodeURIComponent("Бүгіннен кейінгі күнді таңдаңыз.")}`);
  const ids = f.getAll("s").map(String).filter((x) => uuid(x));
  if (!ids.length) redirect(`${back}&err=${encodeURIComponent("Кемінде бір оқушыны белгілеңіз.")}`);
  const r = await sql`insert into due_extensions (assignment_id, student_id, due_at)
    select ${assignmentId}, m.student_id, ${due} from class_members m where m.class_id = ${a.class_id} and m.student_id = any(${ids}::uuid[])
    on conflict (assignment_id, student_id) do update set due_at = excluded.due_at`;
  revalidatePath("/mugalim", "layout");
  revalidatePath("/oqushy", "layout");
  redirect(`${back}&ext=${r.count}`);
}

/** Teacher's short voice comment on a submission (≤ 20 s, ≤ 1 MB), played on the student's result page. */
export async function saveVoice(subId: string, f: FormData): Promise<{ error?: string; ok?: boolean }> {
  const u = await requireRole("teacher");
  await ownSubmission(u.id, subId);
  const file = f.get("audio");
  if (!(file instanceof File) || file.size === 0) return { error: "Жазба бос." };
  if (file.size > 1024 * 1024) return { error: "Жазба тым ұзын: 20 секундқа дейін сөйлеңіз." };
  const mime = file.type.split(";")[0];
  if (!/^audio\/(webm|ogg|mp4|mpeg|aac|x-m4a)$/.test(mime)) return { error: "Бұл дыбыс пішімі қабылданбайды." };
  const audio = new Uint8Array(await file.arrayBuffer());
  await sql`insert into submission_audio (submission_id, audio, mime) values (${subId}, ${audio}, ${mime})
    on conflict (submission_id) do update set audio = excluded.audio, mime = excluded.mime, created_at = now()`;
  revalidatePath("/mugalim/natizheler", "layout");
  revalidatePath("/oqushy", "layout");
  return { ok: true };
}

export async function deleteVoice(subId: string): Promise<{ ok: boolean }> {
  const u = await requireRole("teacher");
  await ownSubmission(u.id, subId);
  await sql`delete from submission_audio where submission_id = ${subId}`;
  revalidatePath("/mugalim/natizheler", "layout");
  revalidatePath("/oqushy", "layout");
  return { ok: true };
}

// ---------- groups ----------

/**
 * Names, emblems and a task for each group from the lesson topic. Student names never reach the AI:
 * the page splits the class itself and only asks for the groups' looks and tasks.
 */
export async function planGroups(p: { topic: string; workId: string; count: number; grade: number }): Promise<{ plan?: GroupPlan; error?: string }> {
  const u = await requireRole("teacher");
  const count = Math.max(2, Math.min(8, Math.round(Number(p.count) || 0)));
  const grade = Math.max(5, Math.min(11, Math.round(Number(p.grade) || 7)));
  const topic = String(p.topic ?? "").trim().slice(0, 200);
  const workId = uuid(String(p.workId ?? ""));
  const [w] = workId ? await sql<{ title: string; author: string; summary: string; text: string | null }[]>`select title, author, summary, text from works where id = ${workId}` : [];
  if (!topic && !w) return { error: "Сабақ тақырыбын жазыңыз немесе кітапханадан шығарма таңдаңыз." };
  const material = w ? [`${w.author}, «${w.title}».`, w.summary, w.text ?? ""].filter(Boolean).join("\n\n") : "";
  const label = topic || `${w!.author}, «${w!.title}»`;
  if (isMock()) return { plan: mockGroups(count, label) };
  try {
    const r = await generateJson(GROUPS_SYSTEM, groupsUser({ topic: label, material, count, grade }), GroupPlanSchema);
    await logUsage(u.id, r.usage);
    if (r.data.groups.length < count) return { error: "ЖИ топтың бәріне атау бермеді. Қайта көріңіз." };
    return { plan: { groups: r.data.groups.slice(0, count) } };
  } catch (e) {
    return { error: failure(e) };
  }
}

// ---------- lesson plan (ҚМЖ) ----------

/** A short-term lesson plan around one of the teacher's sets. Not stored: the teacher downloads it. */
export async function planLesson(setId: string): Promise<{ plan?: LessonPlan; error?: string }> {
  const u = await requireRole("teacher");
  await ownSet(u.id, setId);
  const [set] = await sql<{ title: string; grade: number; objective: string; material_text: string }[]>`select title, grade, objective, material_text from task_sets where id = ${setId}`;
  const tasks = await sql<{ type: Task["type"]; prompt: string; points: number }[]>`select type, prompt, points from tasks where set_id = ${setId} order by position`;
  if (!tasks.length) return { error: "Жинақта тапсырма жоқ: алдымен тапсырма қосыңыз." };
  if (isMock()) return { plan: mockLessonPlan({ title: set.title, objective: set.objective, tasks: tasks.length }) };
  try {
    const r = await generateJson(
      KMZH_SYSTEM,
      kmzhUser({ title: set.title, grade: set.grade, objective: set.objective, material: set.material_text, tasks: tasks.map((t, i) => ({ n: i + 1, type: TASK_TYPE_LABEL[t.type], prompt: t.prompt, points: t.points })) }),
      LessonPlanSchema,
    );
    await logUsage(u.id, r.usage);
    return { plan: r.data };
  } catch (e) {
    return { error: failure(e) };
  }
}

// ---------- students, announcements, class goal ----------

async function ownStudent(teacherId: string, studentId: string) {
  if (!uuid(studentId)) throw new Error("not your student");
  const [s] = await sql`select 1 from class_members m join classes c on c.id = m.class_id where m.student_id = ${studentId} and c.teacher_id = ${teacherId}`;
  if (!s) throw new Error("not your student");
}

/** A new random PIN for a student who forgot theirs: shown to the teacher once, stored only as a hash. */
export async function resetPin(studentId: string): Promise<{ pin: string }> {
  const u = await requireRole("teacher");
  await ownStudent(u.id, studentId);
  const pin = String(randomInt(0, 10000)).padStart(4, "0");
  await sql`update profiles set pin_hash = ${hashSecret(pin)} where id = ${studentId} and role = 'student'`;
  return { pin };
}

export type NoteState = { ok?: string; error?: string; text?: string };

export async function postNote(classId: string, _: NoteState, f: FormData): Promise<NoteState> {
  const u = await requireRole("teacher");
  await ownClass(u.id, classId);
  const text = str(f, "text");
  if (!text) return { error: "Хабарландыру мәтінін жазыңыз." };
  if (text.length > 500) return { error: "Хабарландыру 500 таңбадан аспасын.", text };
  await sql`insert into class_notes (class_id, text) values (${classId}, ${text})`;
  revalidatePath("/mugalim/synyptar");
  revalidatePath("/oqushy");
  return { ok: "Жарияланды: оқушылар басты бетте бір апта көреді." };
}

export async function deleteNote(noteId: string) {
  const u = await requireRole("teacher");
  if (!uuid(noteId)) return;
  const [n] = await sql`delete from class_notes n using classes c where n.id = ${noteId} and c.id = n.class_id and c.teacher_id = ${u.id} returning n.*`;
  if (n) await keepForUndo(u.id, "class_notes", n, String(n.text));
  revalidatePath("/mugalim/synyptar");
  revalidatePath("/oqushy");
}

export async function setGoal(classId: string, f: FormData) {
  const u = await requireRole("teacher");
  await ownClass(u.id, classId);
  const n = Number(str(f, "goal"));
  const goal = Number.isInteger(n) && n >= 10 && n <= 100000 ? n : null;
  await sql`update classes set goal = ${goal} where id = ${classId}`;
  revalidatePath("/mugalim/synyptar");
  revalidatePath("/oqushy", "layout");
}

// ---------- AI lesson helpers: ой қозғау, қорғау сұрақтары, түсінбеушілік есебі ----------

type Ai<T> = { data: T } | { error: string };

async function teacherAi<T>(teacherId: string, run: () => Promise<{ data: T; usage?: Usage }>): Promise<Ai<T>> {
  try {
    const r = await run();
    await logUsage(teacherId, r.usage);
    return { data: r.data };
  } catch (e) {
    console.error(e);
    return { error: e instanceof AiError ? e.userMessage : "ЖИ жауап бере алмады. Сәлден кейін қайталаңыз." };
  }
}

/** Three problem questions that tie the work to the students' own lives, for the start of a lesson. */
export async function lessonHook(slug: string, grade: number): Promise<Ai<Questions>> {
  const u = await requireRole("teacher");
  const [w] = await sql<{ title: string; summary: string }[]>`select title, summary from works where slug = ${String(slug)}`;
  if (!w) return { error: "Шығарманы таңдаңыз." };
  const p = { work: w.title, grade: Number(grade) || 7, summary: w.summary };
  return teacherAi(u.id, async () => (isMock() ? { data: mockHook(p) } : generateJson(HOOK_SYSTEM, hookUser(p), QuestionsSchema)));
}

/** Two oral-defence questions built on this student's own open answers. Answers with personal data stay out. */
export async function defenseQuestions(subId: string): Promise<Ai<Questions>> {
  const u = await requireRole("teacher");
  await ownSubmission(u.id, subId);
  const rows = await sql<{ prompt: string; answer: string | null }[]>`
    select t.prompt, s.answers->>t.id::text as answer from submissions s join assignments a on a.id = s.assignment_id
    join tasks t on t.set_id = a.set_id where s.id = ${subId} and t.type = 'open' order by t.position`;
  const items = rows.filter((r) => r.answer && r.answer.trim().length > 15 && checkMessage(r.answer).ok).map((r) => ({ prompt: r.prompt, answer: r.answer!.slice(0, 1200) }));
  if (!items.length) return { error: "Бұл жұмыста ашық жауап жоқ не ол тым қысқа." };
  return teacherAi(u.id, async () => (isMock() ? { data: mockDefense(items) } : generateJson(DEFENSE_SYSTEM, defenseUser(items), QuestionsSchema)));
}

/** The class's three most common misunderstandings, from the closed tasks it missed most. Names never go to the AI. */
export async function misconceptionReport(classId: string): Promise<Ai<Misconceptions>> {
  const u = await requireRole("teacher");
  await ownClass(u.id, classId);
  const rows = await sql<(DbTask & { answer: unknown; got: number })[]>`
    select t.id, t.type, t.prompt, t.options, t.answer_key, t.criteria, t.points, t.source_ref,
      s.answers->t.id::text as answer, coalesce((s.auto_scores->>t.id::text)::int, 0) as got
    from submissions s join assignments a on a.id = s.assignment_id join tasks t on t.set_id = a.set_id
    where a.class_id = ${classId} and t.type <> 'open'`;
  const byTask = new Map<string, { t: DbTask; n: number; ok: number; wrong: Map<string, number> }>();
  for (const r of rows) {
    const e = byTask.get(r.id) ?? { t: r, n: 0, ok: 0, wrong: new Map() };
    e.n++;
    if (r.got >= r.points) e.ok++;
    else {
      const a = formatAnswer(r, r.answer);
      e.wrong.set(a, (e.wrong.get(a) ?? 0) + 1);
    }
    byTask.set(r.id, e);
  }
  const worst = [...byTask.values()]
    .filter((e) => e.wrong.size)
    .sort((a, b) => a.ok / a.n - b.ok / b.n)
    .slice(0, 5)
    .map((e) => ({
      prompt: e.t.prompt.slice(0, 200),
      right: formatAnswer(e.t, e.t.answer_key),
      wrong: [...e.wrong].sort((a, b) => b[1] - a[1]).slice(0, 2).map(([a]) => a),
      pct: Math.round((100 * e.ok) / e.n),
    }));
  if (!worst.length) return { error: "Жабық сұрақтарда қате әлі жоқ: есепке дерек жетпейді." };
  return teacherAi(u.id, async () => (isMock() ? { data: mockMisconceptions(worst) } : generateJson(MISCON_SYSTEM, misconUser(worst), MisconceptionsSchema)));
}

// ---------- grading at scale: ұқсас жауаптар, жылдам тексеру ----------

export type ClusterView = { label: string; comment: string; score: number; subs: { id: string; name: string; answer: string }[] };

/**
 * Similar open answers to one task in groups (Gradescope style). Only the answers go to the AI, by
 * number; names are matched back here. Answers that hold personal data stay out, in their own group.
 */
/** «Өз рубрикам»: the teacher's criterion becomes descriptors; the text goes back into the form, saved only by the teacher. */
export async function rubricFrom(setId: string, taskId: string, criterion: string): Promise<Ai<RubricAi>> {
  const u = await requireRole("teacher");
  await ownSet(u.id, setId);
  if (!uuid(taskId)) return { error: "Тапсырма табылмады." };
  const c = String(criterion).trim().slice(0, 500);
  if (c.length < 5) return { error: "Алдымен критерийді жазыңыз." };
  if (!checkMessage(c).ok) return { error: "Критерийде жеке дерек болмасын." };
  const [t] = await sql<{ prompt: string; points: number }[]>`select prompt, points from tasks where id = ${taskId} and set_id = ${setId}`;
  if (!t) return { error: "Тапсырма табылмады." };
  const p = { prompt: t.prompt, criterion: c, points: t.points };
  return teacherAi(u.id, async () => (isMock() ? { data: mockRubric(p) } : generateJson(RUBRIC_SYSTEM, rubricUser(p), rubricSchema(t.points))));
}

export async function groupAnswers(assignmentId: string, taskId: string): Promise<Ai<{ max: number; groups: ClusterView[] }>> {
  const u = await requireRole("teacher");
  if (!uuid(assignmentId) || !uuid(taskId)) return { error: "Тапсырма табылмады." };
  const rows = await sql<{ id: string; name: string; answer: string | null; prompt: string; criteria: string; points: number }[]>`
    select s.id, p.full_name as name, s.answers->>t.id::text as answer, t.prompt, t.criteria, t.points
    from submissions s join assignments a on a.id = s.assignment_id join classes c on c.id = a.class_id
    join tasks t on t.set_id = a.set_id join profiles p on p.id = s.student_id
    where a.id = ${assignmentId} and t.id = ${taskId} and t.type = 'open' and c.teacher_id = ${u.id} order by p.full_name`;
  const usable = rows.filter((r) => r.answer && r.answer.trim().length > 2 && checkMessage(r.answer).ok);
  if (usable.length < 3) return { error: "Топтауға кемінде 3 жауап керек." };
  const t = rows[0];
  const p = { prompt: t.prompt, criteria: t.criteria, max: t.points, answers: usable.map((r) => r.answer!.slice(0, 600)) };
  const r = await teacherAi(u.id, async () => (isMock() ? { data: mockClusters(p) } : generateJson(CLUSTER_SYSTEM, clusterUser(p), ClustersSchema)));
  if ("error" in r) return r;
  const seen = new Set<number>();
  const groups: ClusterView[] = r.data.groups.map((g) => ({
    label: g.label,
    comment: g.comment,
    score: Math.min(t.points, g.score),
    subs: g.members.filter((i) => i < usable.length && !seen.has(i) && seen.add(i)).map((i) => ({ id: usable[i].id, name: usable[i].name, answer: usable[i].answer! })),
  })).filter((g) => g.subs.length);
  const rest = rows.filter((x) => !usable.includes(x) || !groups.some((g) => g.subs.some((s) => s.id === x.id)));
  if (rest.length) groups.push({ label: "Жеке қарау керек", comment: "", score: 0, subs: rest.map((x) => ({ id: x.id, name: x.name, answer: x.answer ?? "—" })) });
  return { data: { max: t.points, groups } };
}

/** One comment and one score for a whole group of answers; the teacher's own decision, so ai_graded turns off. */
export async function applyGroup(assignmentId: string, taskId: string, subIds: string[], score: number, comment: string): Promise<{ ok: number } | { error: string }> {
  const u = await requireRole("teacher");
  if (!uuid(assignmentId) || !uuid(taskId) || !subIds.every((id) => uuid(id))) return { error: "Дерек дұрыс емес." };
  const [t] = await sql<{ points: number }[]>`
    select t.points from tasks t join assignments a on a.set_id = t.set_id join classes c on c.id = a.class_id
    where a.id = ${assignmentId} and t.id = ${taskId} and c.teacher_id = ${u.id}`;
  if (!t) return { error: "Тапсырма табылмады." };
  const pts = Math.max(0, Math.min(t.points, Math.round(Number(score)) || 0));
  const note = String(comment ?? "").trim().slice(0, 500);
  const done = await sql`update submissions set
      teacher_scores = teacher_scores || jsonb_build_object(${taskId}::text, ${pts}::int),
      ai_suggestions = ai_suggestions || jsonb_build_object(${taskId}::text, jsonb_build_object('suggested_score', ${pts}::int, 'feedback', ${note}::text)),
      status = 'graded', ai_graded = false, reviewed_at = now()
    where assignment_id = ${assignmentId} and id = any(${subIds}::uuid[]) returning id`;
  revalidatePath("/mugalim/natizheler", "layout");
  revalidatePath("/oqushy", "layout");
  return { ok: done.length };
}

/**
 * Жылдам тексеру: the teacher confirms a work from the phone. Unchanged scores keep the AI's mark
 * (ai_graded stays); a changed score is the teacher's own grade.
 */
export async function confirmWork(subId: string, scores: Record<string, number>): Promise<{ ok: true } | { error: string }> {
  const u = await requireRole("teacher");
  if (!uuid(subId)) return { error: "Жұмыс табылмады." };
  const s = await ownSubmission(u.id, subId);
  const open = await sql<{ id: string; points: number }[]>`select id, points from tasks where set_id = ${s.set_id} and type = 'open'`;
  const [cur] = await sql<{ teacher_scores: Record<string, number> }[]>`select teacher_scores from submissions where id = ${subId}`;
  const next = Object.fromEntries(open.map((t) => [t.id, Math.max(0, Math.min(t.points, Math.round(Number(scores?.[t.id] ?? cur.teacher_scores[t.id] ?? 0))))]));
  const changed = open.some((t) => next[t.id] !== cur.teacher_scores[t.id]);
  await sql`update submissions set teacher_scores = ${sql.json(next)}, status = 'graded', reviewed_at = now()${changed ? sql`, ai_graded = false` : sql``} where id = ${subId}`;
  revalidatePath("/mugalim/natizheler", "layout");
  revalidatePath("/oqushy", "layout");
  return { ok: true };
}

// ---------- the AI's second look at a set, term letters ----------

/** Екінші тексеру: the AI reviews a set's keys, ambiguity and level against the material; kept on the set. */
export async function reviewSet(setId: string): Promise<Ai<Review>> {
  const u = await requireRole("teacher");
  await ownSet(u.id, setId);
  const [set] = await sql<{ grade: number; material_text: string }[]>`select grade, material_text from task_sets where id = ${setId}`;
  const tasks = await sql<DbTask[]>`select id, type, prompt, options, answer_key, criteria, points, source_ref from tasks where set_id = ${setId} order by position`;
  if (!tasks.length) return { error: "Жинақта тапсырма жоқ." };
  const p = { grade: set.grade, material: set.material_text.slice(0, 8000), tasks: tasks.map((t) => ({ prompt: t.prompt, type: TASK_TYPE_LABEL[t.type], options: t.options, key: formatAnswer(t, t.answer_key), criteria: t.criteria })) };
  const r = await teacherAi(u.id, async () => (isMock() ? { data: mockReview(tasks) } : generateJson(REVIEW_SYSTEM, reviewUser(p), ReviewSchema)));
  if ("error" in r) return r;
  const data = { ...r.data, items: r.data.items.filter((i) => i.task <= tasks.length) };
  await sql`update task_sets set review = ${sql.json({ ...data, at: new Date().toISOString() })} where id = ${setId}`;
  revalidatePath(`/mugalim/bank/${setId}`);
  return { data };
}

export type Letter = { name: string; text: string };

/** Тоқсан соңындағы хат: a short personal letter per student from their mark and skills. Names never go to the AI. */
export async function termLetters(classId: string): Promise<Ai<Letter[]>> {
  const u = await requireRole("teacher");
  await ownClass(u.id, classId);
  const scored = scoredRows(sql`select student_id from class_members where class_id = ${classId}`, classId);
  const [students, skills] = await Promise.all([
    sql<{ id: string; full_name: string; pct: number | null; done: number }[]>`
      select p.id, p.full_name,
        (select round(100.0 * sum(got) / nullif(sum(max), 0))::int from (${scored}) x where x.student_id = p.id) as pct,
        (select count(*)::int from submissions s join assignments a on a.id = s.assignment_id where a.class_id = ${classId} and s.student_id = p.id) as done
      from class_members m join profiles p on p.id = m.student_id where m.class_id = ${classId} order by p.full_name`,
    sql<{ student_id: string; skill: string; pct: number; n: number }[]>`
      select student_id, skill, round(100.0 * sum(got) / nullif(sum(max), 0))::int as pct, count(*)::int as n
      from (${scored}) x group by student_id, skill having sum(max) > 0`,
  ]);
  if (!students.length) return { error: "Сыныпта оқушы жоқ." };
  const rows = students.slice(0, 60).map((s) => ({
    mark: s.pct === null ? "жоқ" : `${mark(s.pct)} (${s.pct}%)`,
    done: s.done,
    skills: groupSkills(skills.filter((k) => k.student_id === s.id)).map(({ label, pct }) => ({ label, pct })),
  }));
  const r = await teacherAi(u.id, async () => (isMock() ? { data: mockLetters(rows) } : generateJson(LETTER_SYSTEM, letterUser(rows), LettersSchema)));
  if ("error" in r) return r;
  return { data: rows.map((_, i) => ({ name: students[i].full_name, text: r.data.letters[i] ?? "" })).filter((l) => l.text) };
}

// ---------- the school's shared bank ----------

/** Puts an approved set into the shared bank, or takes it out. Only tasks are shared, never student data. */
export async function shareSet(setId: string, on: boolean) {
  const u = await requireRole("teacher");
  await ownSet(u.id, setId);
  await sql`update task_sets set shared = ${!!on} where id = ${setId} and status = 'approved' and parent_id is null`;
  revalidatePath("/mugalim/bank", "layout");
}

/** «Пайдалы болды»: one mark per teacher, a second press takes it back. Not on one's own set. */
export async function likeSet(setId: string) {
  const u = await requireRole("teacher");
  if (!uuid(setId)) return;
  const del = await sql`delete from set_likes where set_id = ${setId} and teacher_id = ${u.id}`;
  if (!del.count) await sql`insert into set_likes (set_id, teacher_id) select id, ${u.id} from task_sets where id = ${setId} and shared and teacher_id <> ${u.id} on conflict do nothing`;
  revalidatePath("/mugalim/bank/ortaq");
}

/** A copy of a shared set (with its inclusive version) in the teacher's own bank, as a draft to adapt. */
export async function copySet(setId: string) {
  const u = await requireRole("teacher");
  if (!uuid(setId)) return;
  const id = await sql.begin(async (tx) => {
    const [src] = await tx<{ id: string }[]>`select id from task_sets where id = ${setId} and shared`;
    if (!src) return null;
    const clone = async (from: string, parent: string | null) => {
      const [n] = await tx`insert into task_sets (teacher_id, method_id, work_id, title, material_text, grade, objective, level, status, ai_generated, ai_note, kind, inclusive, parent_id)
        select ${u.id}, method_id, work_id, title, material_text, grade, objective, level, 'draft', ai_generated, 'Ортақ банктен көшірілді: тексеріп, бекітіңіз.', kind, inclusive, ${parent}
        from task_sets where id = ${from} returning id`;
      await tx`insert into tasks (set_id, position, type, prompt, options, answer_key, criteria, points, source_ref)
        select ${n.id}, position, type, prompt, options, answer_key, criteria, points, source_ref from tasks where set_id = ${from}`;
      return n.id as string;
    };
    const main = await clone(src.id, null);
    for (const c of await tx<{ id: string }[]>`select id from task_sets where parent_id = ${src.id}`) await clone(c.id, main);
    return main;
  });
  if (!id) redirect("/mugalim/bank/ortaq");
  revalidatePath("/mugalim/bank", "layout");
  redirect(`/mugalim/bank/${id}`);
}

// ---------- class game: рулар, сыйлық сөресі, оқушы сұрақтары; list import ----------

/** Deals the class into four teams at random, evenly. Pressing again deals anew. */
export async function makeClans(classId: string) {
  const u = await requireRole("teacher");
  await ownClass(u.id, classId);
  const ids = (await sql<{ student_id: string }[]>`select student_id from class_members where class_id = ${classId}`).map((r) => r.student_id);
  const dealt = dealClans(ids, () => randomInt(1_000_000) / 1_000_000);
  await sql.begin(async (tx) => {
    for (const [id, clan] of dealt) await tx`update class_members set clan = ${clan} where class_id = ${classId} and student_id = ${id}`;
  });
  revalidatePath("/mugalim/oiyn");
  revalidatePath("/oqushy", "layout");
}

export async function addReward(classId: string, f: FormData) {
  const u = await requireRole("teacher");
  await ownClass(u.id, classId);
  const title = str(f, "title").slice(0, 80);
  const cost = Math.round(Number(f.get("cost")));
  if (title.length < 2 || !(cost >= 1 && cost <= 5000)) redirect(`/mugalim/oiyn?c=${classId}&err=${encodeURIComponent("Сыйлық атауы мен құнын (1–5000 ұпай) жазыңыз.")}`);
  await sql`insert into class_rewards (class_id, title, cost) values (${classId}, ${title}, ${cost})`;
  revalidatePath("/mugalim/oiyn");
  revalidatePath("/oqushy", "layout");
  redirect(`/mugalim/oiyn?c=${classId}&ok=reward`);
}

export async function deleteReward(rewardId: string) {
  const u = await requireRole("teacher");
  if (!uuid(rewardId)) return;
  await sql`delete from class_rewards r using classes c where r.id = ${rewardId} and c.id = r.class_id and c.teacher_id = ${u.id}`;
  revalidatePath("/mugalim/oiyn");
  revalidatePath("/oqushy", "layout");
}

/** The teacher handed the reward over. */
export async function giveReward(claimId: string) {
  const u = await requireRole("teacher");
  if (!uuid(claimId)) return;
  await sql`update reward_claims rc set status = 'given' from class_rewards r join classes c on c.id = r.class_id
    where rc.id = ${claimId} and r.id = rc.reward_id and c.teacher_id = ${u.id}`;
  revalidatePath("/mugalim/oiyn");
  revalidatePath("/oqushy", "layout");
}

/** Approve or reject a student's quiz question; an approved one pays its author 5 points, once. */
export async function moderateQuestion(questionId: string, approve: boolean) {
  const u = await requireRole("teacher");
  if (!uuid(questionId)) return;
  const [q] = await sql<{ author_id: string }[]>`update student_questions q set status = ${approve ? "approved" : "rejected"}
    from classes c where q.id = ${questionId} and c.id = q.class_id and c.teacher_id = ${u.id} and q.status = 'pending' returning q.author_id`;
  if (q && approve) await addPoints(q.author_id, 5, `sq-author:${questionId}`);
  revalidatePath("/mugalim/oiyn");
  revalidatePath("/oqushy", "layout");
}

export type ImportState = { error?: string; added?: { name: string; pin: string }[]; skipped?: string[]; text?: string } | undefined;

/**
 * Тізімді енгізу: names pasted from Excel become students of the class, each with a random PIN,
 * shown once on a sheet to print and cut. Names already in the class are skipped.
 */
export async function importStudents(classId: string, _: ImportState, f: FormData): Promise<ImportState> {
  const u = await requireRole("teacher");
  await ownClass(u.id, classId);
  const text = String(f.get("names") ?? "");
  const names = parseNames(text);
  if (!names.length) return { error: "Тізім бос. Excel-ден аты-жөні бағанын көшіріп қойыңыз: бір жолға бір оқушы.", text };
  const have = new Set((await sql<{ n: string }[]>`select lower(p.full_name) as n from class_members m join profiles p on p.id = m.student_id where m.class_id = ${classId}`).map((r) => r.n));
  const fresh = names.filter((n) => !have.has(n.toLowerCase()));
  const added = fresh.map((name) => ({ name, pin: String(randomInt(1000, 10000)) }));
  await sql.begin(async (tx) => {
    for (const a of added) {
      const [s] = await tx`insert into profiles (role, full_name, pin_hash) values ('student', ${a.name}, ${hashSecret(a.pin)}) returning id`;
      await tx`insert into class_members (class_id, student_id) values (${classId}, ${s.id})`;
    }
  });
  revalidatePath("/mugalim", "layout");
  return { added, skipped: names.filter((n) => have.has(n.toLowerCase())) };
}
