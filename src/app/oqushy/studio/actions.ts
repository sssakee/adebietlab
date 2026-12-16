"use server";
import { requireRole } from "@/lib/auth";
import { sql } from "@/lib/db";
import { AiError, generateJson, isMock, type Usage } from "@/lib/ai";
import { AdaptSchema, BloomSchema, CheckSchema, HuntSchema, PoemFeedbackSchema, type Adapt, type Bloom, type Check, type Hunt, type PoemFeedback } from "@/lib/ai/schemas";
import { ADAPT_SYSTEM, BLOOM_SYSTEM, CHECK_SYSTEM, HUNT_SYSTEM, POEM_SYSTEM, bloomUser, huntUser, poemUser, workUser } from "@/lib/ai/prompts/studio";
import { mockBloom, mockCheck, mockHunt, mockPoemFeedback, mockSummary } from "@/lib/ai/mock";
import { aiUsedToday, logAiRequest, STUDENT_LIMIT } from "@/lib/ai-quota";
import { checkMessage } from "@/lib/safety";
import { countSyllables, meterName, rhymeScheme, RHYME_TYPES } from "@/lib/poem";

type Out<T> = { data: T } | { error: string };

/** Quota first, then the AI (or the demo rules), then the log: the shared daily limit holds for every tool. */
async function ask<T>(studentId: string, run: () => Promise<{ data: T; usage?: Usage }>): Promise<Out<T>> {
  if ((await aiUsedToday(studentId)) >= STUDENT_LIMIT) return { error: `Бүгінгі ${STUDENT_LIMIT} ЖИ сұрағының шегі бітті. Ертең жалғастыр.` };
  try {
    const r = await run();
    await logAiRequest(studentId, r.usage);
    return { data: r.data };
  } catch (e) {
    console.error(e);
    return { error: e instanceof AiError ? e.userMessage : "ЖИ жауап бере алмады. Сәлден кейін қайталап көр." };
  }
}

const work = async (slug: string) =>
  (await sql<{ title: string; author: string; genre: string; summary: string }[]>`select title, author, genre, summary from works where slug = ${slug}`)[0];

export type PoemReport = { lines: { text: string; n: number }[]; scheme: string; meter: string; feedback?: PoemFeedback; error?: string };

/** Ақын шеберханасы: meter and rhyme by poem.ts rules, imagery feedback by the AI. */
export async function poemWorkshop(title: string, text: string): Promise<PoemReport | { error: string }> {
  const u = await requireRole("student");
  const lines = String(text).split("\n").map((l) => l.trim()).filter(Boolean).slice(0, 24);
  if (lines.length < 2) return { error: "Кемінде екі жол жаз." };
  const body = lines.join("\n");
  const check = checkMessage(`${title}\n${body}`);
  if (!check.ok) return { error: check.message };
  const counts = lines.map((l) => countSyllables(l));
  const common = [...counts].sort((a, b) => counts.filter((x) => x === b).length - counts.filter((x) => x === a).length)[0];
  const scheme = lines.length >= 4 ? rhymeScheme(lines.slice(0, 4)) : rhymeScheme(lines);
  const meter = meterName(common);
  const facts = `жолдағы буын саны: ${counts.join(", ")}; өлшемі: ${meter}; алғашқы шумақтың ұйқасы: ${scheme}${RHYME_TYPES[scheme] ? ` (${RHYME_TYPES[scheme]})` : ""}`;
  const r = await ask(u.id, async () =>
    isMock() ? { data: mockPoemFeedback({ lines, facts }) } : generateJson(POEM_SYSTEM, poemUser({ title: String(title).slice(0, 80), text: body, facts }), PoemFeedbackSchema),
  );
  const base = { lines: lines.map((t, i) => ({ text: t, n: counts[i] })), scheme, meter };
  return "error" in r ? { ...base, error: r.error } : { ...base, feedback: r.data };
}

/** Сұрақты өзің құр: the Bloom level of a student's own question and one level higher. */
export async function bloomQuestion(slug: string, question: string): Promise<Out<Bloom>> {
  const u = await requireRole("student");
  const q = String(question).trim().slice(0, 300);
  if (q.length < 8) return { error: "Сұрағыңды толық жаз." };
  const check = checkMessage(q);
  if (!check.ok) return { error: check.message };
  const w = await work(slug);
  if (!w) return { error: "Шығарманы таңда." };
  return ask(u.id, async () => (isMock() ? { data: mockBloom({ question: q }) } : generateJson(BLOOM_SYSTEM, bloomUser({ work: w.title, summary: w.summary, question: q }), BloomSchema)));
}

/** «ЖИ-дің қатесін тап»: a short analysis with exactly two planted mistakes, built from the library summary. */
export async function errorHunt(slug: string): Promise<Out<Hunt>> {
  const u = await requireRole("student");
  const w = await work(slug);
  if (!w || w.summary.length < 80) return { error: "Бұл шығарманың сипаттамасы қысқа. Басқасын таңда." };
  const p = { work: w.title, author: w.author, genre: w.genre, summary: w.summary };
  return ask(u.id, async () => (isMock() ? { data: mockHunt(p) } : generateJson(HUNT_SYSTEM, huntUser(p), HuntSchema)));
}

export type WorkAi = { kind: "simple" | "deep"; text: string } | { kind: "check"; questions: Check["questions"] };

/**
 * The work's summary adapted to a younger or older reader, or a three-question comprehension check.
 * Made once per work and kept: the whole school reads the same result, and only the first request counts.
 */
export async function workAi(slug: string, kind: "simple" | "deep" | "check"): Promise<Out<WorkAi>> {
  const u = await requireRole("student");
  if (!["simple", "deep", "check"].includes(kind)) return { error: "Белгісіз сұрау." };
  const [w] = await sql<{ id: string; title: string; author: string; genre: string; summary: string }[]>`select id, title, author, genre, summary from works where slug = ${slug}`;
  if (!w || w.summary.length < 80) return { error: "Бұл шығарманың сипаттамасы қысқа, ЖИ-ге сүйенетін дерек жетпейді." };
  const [kept] = await sql<{ data: Record<string, unknown> }[]>`select data from work_ai where work_id = ${w.id} and kind = ${kind}`;
  const shape = (data: Record<string, unknown>): WorkAi =>
    kind === "check" ? { kind, questions: (data as Check).questions } : { kind, text: (data as Adapt).text };
  if (kept) return { data: shape(kept.data) };
  const p = { work: w.title, author: w.author, genre: w.genre, summary: w.summary };
  const r =
    kind === "check"
      ? await ask(u.id, async () => (isMock() ? { data: mockCheck(p) } : generateJson(CHECK_SYSTEM, workUser(p), CheckSchema)))
      : await ask(u.id, async () => (isMock() ? { data: mockSummary(kind, p) } : generateJson(ADAPT_SYSTEM(kind), workUser(p), AdaptSchema)));
  if ("error" in r) return r;
  await sql`insert into work_ai (work_id, kind, data) values (${w.id}, ${kind}, ${sql.json(r.data)}) on conflict do nothing`;
  return { data: shape(r.data as Record<string, unknown>) };
}
