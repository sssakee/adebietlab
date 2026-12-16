"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { sql } from "@/lib/db";
import { compareMap, compareTimeline, PLOT_ELEMENTS, POINTS, scoreTask, type Answer, type Edge } from "@/lib/grading";
import { cleanLook, type Look } from "@/lib/avatar";
import { addPoints, getWork, seesAssignment } from "@/lib/queries";
import { CreativeSchema, type Task } from "@/lib/ai/schemas";
import { AiError, generateJson, isMock } from "@/lib/ai";
import { CREATIVE_SYSTEM, creativeUser } from "@/lib/ai/prompts/creative";
import { mockCreative } from "@/lib/ai/mock";
import { aiUsedToday, logAiRequest, STUDENT_LIMIT } from "@/lib/ai-quota";
import { CHARACTERS } from "@/lib/characters";
import { CRITERIA, KIND, MIN_WORDS, words, type CreativeKind } from "@/lib/creative";
import { checkMessage } from "@/lib/safety";
import { aiGrade } from "@/lib/ai-grade";
import { isGoal, GOALS } from "@/lib/goals";
import { ReflectSchema, type Reflect } from "@/lib/ai/schemas";
import { REFLECT_SYSTEM, reflectUser } from "@/lib/ai/prompts/studio";
import { mockReflect } from "@/lib/ai/mock";
import { SKILL } from "@/lib/skills";
import { HEROES, heroOptions } from "@/lib/heroes";

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

/** Upserts a lab result; returns the previous result (null on first save). */
async function saveLab(studentId: string, workId: string, kind: string, data: object, result: object, shared = false) {
  const [prev] = await sql<{ result: Record<string, unknown> }[]>`
    select result from lab_works where student_id = ${studentId} and work_id = ${workId} and kind = ${kind}`;
  await sql`insert into lab_works (student_id, work_id, kind, data, result, shared)
    values (${studentId}, ${workId}, ${kind}, ${sql.json(data as never)}, ${sql.json(result as never)}, ${shared})
    on conflict (student_id, work_id, kind) do update
      set data = excluded.data, result = excluded.result, shared = excluded.shared, updated_at = now()`;
  return prev?.result ?? null;
}

export type OlenResult = { meter_ok: boolean; rhyme_ok: boolean } | null;

export async function checkOlen(slug: string, meter: string, rhyme: string): Promise<OlenResult> {
  const u = await requireRole("student");
  const w = await getWork(slug);
  if (!w?.lab.poem) return null;
  const result = { meter_ok: meter === w.lab.poem.meter, rhyme_ok: rhyme === w.lab.poem.rhyme };
  const prev = await saveLab(u.id, w.id, "olen", { meter, rhyme }, result);
  // Points once: the first time both answers are right.
  if (result.meter_ok && result.rhyme_ok && !(prev?.meter_ok && prev?.rhyme_ok)) await addPoints(u.id, POINTS.olen, `olen:${slug}`);
  revalidatePath("/oqushy");
  return result;
}

async function mapEdges(studentId: string, workId: string) {
  const [row] = await sql<{ data: { edges?: Edge[] } }[]>`
    select data from lab_works where student_id = ${studentId} and work_id = ${workId} and kind = 'char_map'`;
  return row?.data.edges ?? [];
}

async function saveMap(studentId: string, slug: string, edges: Edge[]) {
  const w = await getWork(slug);
  if (!w?.lab.reference) return;
  const cmp = compareMap(w.lab.reference, edges);
  const result = { found: cmp.found, total: cmp.total, missing: cmp.missing.map((e) => [e.from, e.to].sort().join("|")) };
  const prev = await saveLab(studentId, w.id, "char_map", { edges }, result);
  const gained = cmp.found - Number(prev?.found ?? 0);
  if (gained > 0) await addPoints(studentId, gained * 2, `char_map:${slug}`);
  if (cmp.found === cmp.total && Number(prev?.found ?? 0) < cmp.total) await addPoints(studentId, POINTS.charMap, `char_map:${slug}`);
  revalidatePath(`/oqushy/zertkhana/karta/${slug}`);
}

export async function addEdge(slug: string, f: FormData) {
  const u = await requireRole("student");
  const w = await getWork(slug);
  const ids = new Set(w?.lab.characters?.map((c) => c.id));
  const from = str(f, "from");
  const to = str(f, "to");
  const evidence = str(f, "evidence").slice(0, 300);
  if (!w || !ids.has(from) || !ids.has(to) || from === to) return;
  const edges = (await mapEdges(u.id, w.id)).filter((e) => [e.from, e.to].sort().join() !== [from, to].sort().join());
  await saveMap(u.id, slug, [...edges, { from, to, evidence }]);
}

export async function removeEdge(slug: string, from: string, to: string) {
  const u = await requireRole("student");
  const w = await getWork(slug);
  if (!w) return;
  const edges = (await mapEdges(u.id, w.id)).filter((e) => !(e.from === from && e.to === to));
  await saveMap(u.id, slug, edges);
}

export async function saveEgerde(slug: string, f: FormData) {
  const u = await requireRole("student");
  const w = await getWork(slug);
  if (!w?.lab.egerde) return;
  const prediction = str(f, "prediction").slice(0, 2000);
  const evidence = str(f, "evidence").slice(0, 500);
  if (prediction.length < 10) redirect(`/oqushy/zertkhana/karta/${slug}?eg=short#egerde`);
  const checklist = w.lab.egerde.checklist.map((_, i) => f.get(`c${i}`) === "on");
  const prev = await saveLab(u.id, w.id, "egerde", { prediction, evidence, checklist }, {}, true);
  if (!prev) await addPoints(u.id, POINTS.egerde, `egerde:${slug}`);
  revalidatePath(`/oqushy/zertkhana/karta/${slug}`);
  redirect(`/oqushy/zertkhana/karta/${slug}?eg=ok#egerde`);
}

export async function toggleVote(slug: string, labWorkId: string) {
  const u = await requireRole("student");
  // Only classmates' shared predictions, never your own.
  const [ok] = await sql`select 1 from lab_works l
    join class_members m on m.student_id = l.student_id
    where l.id = ${labWorkId} and l.shared and l.student_id <> ${u.id} and m.class_id = ${u.class_id}`;
  if (!ok) return;
  const del = await sql`delete from lab_votes where lab_work_id = ${labWorkId} and student_id = ${u.id}`;
  if (!del.count) await sql`insert into lab_votes values (${labWorkId}, ${u.id})`;
  revalidatePath(`/oqushy/zertkhana/karta/${slug}`);
}

type DbTask = Task & { id: string };

export async function submitAssignment(assignmentId: string, f: FormData) {
  const u = await requireRole("student");
  const [a] = await sql`select a.id, a.set_id from assignments a
    where a.id = ${assignmentId} and a.kind = 'tasks' and a.class_id = ${u.class_id} and ${seesAssignment(u.id)}`;
  if (!a) return;
  const [done] = await sql`select 1 from submissions where assignment_id = ${a.id} and student_id = ${u.id}`;
  if (done) redirect(`/oqushy/tapsyrmalar/${assignmentId}`);

  const tasks = await sql<DbTask[]>`select * from tasks where set_id = ${a.set_id} order by position`;
  const answers: Record<string, Answer> = {};
  const auto: Record<string, number> = {};
  for (const t of tasks) {
    const key = `t_${t.id}`;
    let ans: Answer;
    if (t.type === "single_choice") ans = f.get(key) === null ? null : Number(f.get(key));
    else if (t.type === "multiple_choice") ans = f.getAll(key).map(Number);
    else if (t.type === "ordering") ans = t.options.map((_, i) => Number(f.get(`${key}_${i}`)) - 1);
    else if (t.type === "matching")
      ans = Object.fromEntries(Object.keys(t.answer_key as Record<string, string>).map((l, i) => [l, String(f.get(`${key}_${i}`) ?? "")]));
    else ans = String(f.get(key) ?? "").slice(0, 4000);
    // ordering: input holds "position of option i"; turn it into "option index at each position"
    if (t.type === "ordering" && Array.isArray(ans)) {
      const pos = ans as number[];
      ans = pos.map((_, p) => pos.indexOf(p));
    }
    answers[t.id] = ans;
    const s = scoreTask(t, ans);
    if (s !== null) auto[t.id] = s;
  }
  const [hint] = await sql`select 1 from ai_hints where assignment_id = ${a.id} and student_id = ${u.id}`;
  const hasOpen = tasks.some((t) => t.type === "open");
  const [sub] = await sql`insert into submissions (assignment_id, student_id, answers, auto_scores, status, used_ai_hint)
    values (${a.id}, ${u.id}, ${sql.json(answers as never)}, ${sql.json(auto)}, ${hasOpen ? "submitted" : "graded"}, ${!!hint})
    on conflict do nothing returning id`;
  if (!sub) redirect(`/oqushy/tapsyrmalar/${assignmentId}`);
  // «Ойлан»: every hint step opened on this assignment costs 2 of its points (never below 2).
  const [steps] = await sql<{ n: number }[]>`select coalesce(sum(steps), 0)::int as n from hint_steps where student_id = ${u.id} and task_id = any(${tasks.map((t) => t.id)}::uuid[])`;
  await addPoints(u.id, Math.max(2, POINTS.assignment - 2 * steps.n), "assignment");
  // The AI checks open answers and writes the feedback at once; if it fails, the teacher grades as before.
  await aiGrade(sub.id);
  revalidatePath("/oqushy", "layout");
  redirect(`/oqushy/tapsyrmalar/${assignmentId}`);
}

export type ZheliResult = ReturnType<typeof compareTimeline> | null;

export async function checkZheli(slug: string, order: string[], elements: Record<string, string>): Promise<ZheliResult> {
  const u = await requireRole("student");
  const w = await getWork(slug);
  const ref = w?.lab.timeline;
  if (!w || !ref) return null;
  const ids = new Set(ref.map((e) => e.id));
  if (order.length !== ref.length || !order.every((id) => ids.has(id))) return null;
  const cleanEls = Object.fromEntries(Object.entries(elements).filter(([k, v]) => ids.has(k) && (PLOT_ELEMENTS as readonly string[]).includes(v)));
  const result = compareTimeline(ref, order, cleanEls);
  const prev = await saveLab(u.id, w.id, "zheli", { order, elements: cleanEls }, result);
  const perfect = (r: { orderOk?: unknown; elementsOk?: unknown; total?: unknown } | null) => !!r && r.orderOk === r.total && r.elementsOk === r.total;
  if (perfect(result) && !perfect(prev)) await addPoints(u.id, POINTS.zheli, `zheli:${slug}`);
  revalidatePath("/oqushy");
  return result;
}

// ---------- creative lab ----------

export type CreativeState = { ok?: string; error?: string } | undefined;

export async function saveCreative(slug: string, kind: CreativeKind, _: CreativeState, f: FormData): Promise<CreativeState> {
  const u = await requireRole("student");
  const w = await getWork(slug);
  const cast = CHARACTERS[slug];
  if (!w || !cast || !(kind in KIND)) return { error: "Бұл шығармаға шығармашылық зертхана жоқ." };
  const text = str(f, "text").slice(0, 6000);
  const to = kind === "hat" ? cast.find((c) => c.name === str(f, "to"))?.name : undefined;
  if (kind === "hat" && !to) return { error: "Хат кімге екенін таңда." };
  if (words(text) < MIN_WORDS) return { error: `Кемінде ${MIN_WORDS} сөз жаз.` };
  const [cur] = await sql<{ data: { text?: string; to?: string }; result: object; teacher_scores: number[] | null }[]>`
    select data, result, teacher_scores from lab_works where student_id = ${u.id} and work_id = ${w.id} and kind = ${kind}`;
  if (cur && cur.data.text === text && cur.data.to === to) return { ok: "Өзгеріс жоқ, жұмыс сақтаулы." };
  // A changed text needs a new AI comment and a new teacher grade.
  const prev = await saveLab(u.id, w.id, kind, to ? { text, to } : { text }, {}, true);
  if (cur?.teacher_scores) await sql`update lab_works set teacher_scores = null where student_id = ${u.id} and work_id = ${w.id} and kind = ${kind}`;
  if (!prev) await addPoints(u.id, POINTS.creative, `${kind}:${slug}`);
  revalidatePath("/oqushy", "layout");
  return { ok: prev ? "✓ Жаңартылды. Мұғалім жаңа нұсқаны көреді." : `✓ Сақталды, мұғалім көреді. +${POINTS.creative} ашылым` };
}

export async function creativeFeedback(slug: string, kind: CreativeKind): Promise<CreativeState> {
  const u = await requireRole("student");
  const w = await getWork(slug);
  if (!w || !(kind in KIND)) return { error: "Жұмыс табылмады." };
  const [l] = await sql<{ id: string; data: { text: string; to?: string }; result: { ai?: unknown } }[]>`
    select id, data, result from lab_works where student_id = ${u.id} and work_id = ${w.id} and kind = ${kind}`;
  if (!l) return { error: "Алдымен жұмысыңды сақта." };
  if (l.result.ai) return { ok: "ЖИ пікірі дайын." };
  const check = checkMessage(l.data.text);
  if (!check.ok) return { error: check.message };
  if ((await aiUsedToday(u.id)) >= STUDENT_LIMIT) return { error: `Бүгінгі ${STUDENT_LIMIT} ЖИ сұрағының шегі бітті. Ертең қайта көр, ал мұғалім жұмысыңды бәрібір көреді.` };
  try {
    const r = isMock()
      ? { data: mockCreative(l.data.text), usage: undefined }
      : await generateJson(CREATIVE_SYSTEM, creativeUser({ task: KIND[kind].task, title: w.title, summary: w.summary, to: l.data.to, criteria: CRITERIA[kind], text: l.data.text }), CreativeSchema);
    await logAiRequest(u.id, r.usage);
    await sql`update lab_works set result = result || ${sql.json({ ai: r.data })} where id = ${l.id}`;
    revalidatePath(`/oqushy/shygarmashylyq/${slug}`);
    return { ok: "✓ ЖИ пікірі дайын." };
  } catch (e) {
    console.error(e);
    return { error: e instanceof AiError ? e.userMessage : "Қате шықты. Қайта көр." };
  }
}

/** «Менің бейнем»: saves the chosen look; locked items are dropped by cleanLook. */
export async function saveAvatar(look: Look): Promise<{ ok: true }> {
  const u = await requireRole("student");
  const [p] = await sql<{ points: number }[]>`select points from profiles where id = ${u.id}`;
  await sql`update profiles set avatar = ${sql.json(cleanLook(look, p.points))} where id = ${u.id}`;
  revalidatePath("/oqushy", "layout");
  return { ok: true };
}

/** «Неге оқимын?»: one of three reasons; a weekly mission and the weekly tip follow it. */
export async function setGoal(goal: string) {
  const u = await requireRole("student");
  if (!isGoal(goal)) return;
  await sql`update profiles set goal = ${goal} where id = ${u.id}`;
  revalidatePath("/oqushy", "layout");
}

export type ReflectState = { error?: string; liked?: string; hard?: string; plan?: string; tip?: Reflect };

/** Апталық рефлексия: three short answers once a week; the AI answers with one small task for next week. */
export async function saveReflection(_: ReflectState, f: FormData): Promise<ReflectState> {
  const u = await requireRole("student");
  const [liked, hard, plan] = ["liked", "hard", "plan"].map((k) => str(f, k).slice(0, 400));
  const back = { liked, hard, plan };
  if ([liked, hard, plan].some((x) => x.length < 3)) return { ...back, error: "Үш сұраққа да қысқаша жауап бер." };
  const check = checkMessage(`${liked}\n${hard}\n${plan}`);
  if (!check.ok) return { ...back, error: check.message };
  if ((await aiUsedToday(u.id)) >= STUDENT_LIMIT) return { ...back, error: `Бүгінгі ${STUDENT_LIMIT} ЖИ сұрағының шегі бітті. Ертең жаз.` };
  const weak = Object.values(SKILL).includes(str(f, "weak")) ? str(f, "weak") : "";
  const [p] = await sql<{ goal: string | null }[]>`select goal from profiles where id = ${u.id}`;
  const input = { liked, hard, plan, weak, goal: isGoal(p.goal) ? GOALS[p.goal].focus : "" };
  try {
    const r = isMock() ? { data: mockReflect(input), usage: undefined } : await generateJson(REFLECT_SYSTEM, reflectUser(input), ReflectSchema);
    await logAiRequest(u.id, r.usage);
    await sql`insert into reflections (student_id, week, liked, hard, plan, tip)
      values (${u.id}, date_trunc('week', now() at time zone 'Asia/Almaty')::date, ${liked}, ${hard}, ${plan}, ${sql.json(r.data)})
      on conflict (student_id, week) do update set liked = excluded.liked, hard = excluded.hard, plan = excluded.plan, tip = excluded.tip, created_at = now()`;
    revalidatePath("/oqushy", "layout");
    return { ...back, tip: r.data };
  } catch (e) {
    console.error(e);
    return { ...back, error: e instanceof AiError ? e.userMessage : "ЖИ жауап бере алмады. Сәлден кейін қайталап көр." };
  }
}

/** Сыйлық сөресі: ask for a class reward; the teacher hands it over and marks it given. */
export async function claimReward(rewardId: string): Promise<{ ok?: string; error?: string }> {
  const u = await requireRole("student");
  const [r] = await sql<{ id: string; cost: number; title: string }[]>`select id, cost, title from class_rewards where id::text = ${String(rewardId)} and class_id = ${u.class_id}`;
  if (!r) return { error: "Сыйлық табылмады." };
  const done = await sql.begin(async (tx) => {
    await tx`select pg_advisory_xact_lock(hashtext(${u.id}))`;
    const [b] = await tx<{ n: number }[]>`select (select points from profiles where id = ${u.id}) - coalesce((select sum(cost) from reward_claims where student_id = ${u.id}), 0)::int as n`;
    if (b.n < r.cost) return false;
    await tx`insert into reward_claims (reward_id, student_id, cost) values (${r.id}, ${u.id}, ${r.cost})`;
    return true;
  });
  if (!done) return { error: "Ұпайың жетпейді." };
  revalidatePath("/oqushy", "layout");
  revalidatePath("/mugalim/oiyn");
  return { ok: `«${r.title}» сұралды. Мұғалім береді.` };
}

export type QuestionState = { ok?: string; error?: string; values?: Record<string, string> } | undefined;

/** Өз сұрағыңды құр: a four-option question for the class quiz; the teacher approves it first. */
export async function proposeQuestion(_: QuestionState, f: FormData): Promise<QuestionState> {
  const u = await requireRole("student");
  const values = Object.fromEntries(["q", "o0", "o1", "o2", "o3", "answer"].map((k) => [k, String(f.get(k) ?? "").trim()]));
  if (!u.class_id) return { error: "Алдымен сыныпқа қосыл.", values };
  const q = values.q.slice(0, 300);
  const options = [0, 1, 2, 3].map((i) => values[`o${i}`].slice(0, 120));
  const answer = Number(values.answer);
  if (q.length < 8) return { error: "Сұрақты толық жаз.", values };
  if (options.some((o) => !o) || new Set(options.map((o) => o.toLowerCase())).size < 4) return { error: "Төрт түрлі нұсқа жаз.", values };
  if (![0, 1, 2, 3].includes(answer)) return { error: "Дұрыс нұсқаны белгіле.", values };
  for (const t of [q, ...options]) {
    const check = checkMessage(t);
    if (!check.ok) return { error: check.message, values };
  }
  const [{ n }] = await sql<{ n: number }[]>`select count(*)::int as n from student_questions where author_id = ${u.id} and status = 'pending'`;
  if (n >= 5) return { error: "Мұғалім алдыңғы сұрақтарыңды әлі қарап жатыр. Сосын жаңасын жаз.", values };
  await sql`insert into student_questions (class_id, author_id, q, options, answer) values (${u.class_id}, ${u.id}, ${q}, ${sql.json(options)}, ${answer})`;
  revalidatePath("/oqushy/baige");
  revalidatePath("/mugalim/oiyn");
  return { ok: "✓ Сұрағың мұғалімге жіберілді. Бекітсе, сыныптастарың ойнайды, саған +5 ұпай." };
}

/** A classmate's approved question: one try each, +1 point when right. */
export async function answerClassQuestion(questionId: string, pick: number): Promise<{ right: number; ok: boolean } | { error: string }> {
  const u = await requireRole("student");
  const [q] = await sql<{ id: string; answer: number }[]>`select id, answer from student_questions
    where id::text = ${String(questionId)} and class_id = ${u.class_id} and status = 'approved' and author_id <> ${u.id}`;
  if (!q) return { error: "Сұрақ табылмады." };
  const reason = `sq:${q.id}`;
  const [seen] = await sql`select 1 from points_log where student_id = ${u.id} and reason = ${reason}`;
  if (seen) return { error: "Бұл сұраққа жауап бердің." };
  const ok = Number(pick) === q.answer;
  await sql`insert into points_log (student_id, points, reason) values (${u.id}, 0, ${reason})`;
  if (ok) await addPoints(u.id, 1, `${reason}:ok`);
  revalidatePath("/oqushy/baige");
  return { right: q.answer, ok };
}

/** «Кейіпкер карточкалары»: the right name opens the card; stars only when it was the first try. */
export async function guessHero(id: string, pick: string): Promise<{ ok: boolean; points: number }> {
  const u = await requireRole("student");
  const h = HEROES.find((x) => x.id === id);
  if (!h || !heroOptions(id).includes(pick)) return { ok: false, points: 0 };
  const [seen] = await sql<{ won: boolean; missed: boolean }[]>`
    select bool_or(reason = ${`hero:${id}`}) as won, bool_or(reason = ${`hero-miss:${id}`}) as missed from points_log where student_id = ${u.id} and reason in (${`hero:${id}`}, ${`hero-miss:${id}`})`;
  if (seen?.won) return { ok: true, points: 0 };
  if (pick !== h.name) {
    if (!seen?.missed) await sql`insert into points_log (student_id, points, reason) values (${u.id}, 0, ${`hero-miss:${id}`})`;
    return { ok: false, points: 0 };
  }
  const points = seen?.missed ? 0 : 2;
  if (points) await addPoints(u.id, points, `hero:${id}`);
  else await sql`insert into points_log (student_id, points, reason) values (${u.id}, 0, ${`hero:${id}`})`;
  revalidatePath("/oqushy", "layout");
  return { ok: true, points };
}
