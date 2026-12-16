import { z } from "zod";
import { GROUP_ICONS } from "../groups";

export const TASK_TYPES = ["single_choice", "multiple_choice", "matching", "ordering", "fill_blank", "open"] as const;

export const TASK_TYPE_LABEL: Record<(typeof TASK_TYPES)[number], string> = {
  single_choice: "Бір жауапты тест",
  multiple_choice: "Бірнеше жауапты тест",
  matching: "Сәйкестендіру",
  ordering: "Ретке қою",
  fill_blank: "Бос орынды толтыру",
  open: "Ашық жауап",
};

/**
 * One generated task. answer_key shape depends on type:
 * single_choice → option index; multiple_choice / ordering → index array;
 * matching → { left: right }; fill_blank → accepted strings; open → null.
 */
export const TaskSchema = z
  .object({
    type: z.enum(TASK_TYPES),
    prompt: z.string().min(5),
    options: z.array(z.string()).default([]),
    answer_key: z.union([z.number().int(), z.array(z.number().int()), z.array(z.string()), z.record(z.string(), z.string()), z.null()]),
    criteria: z.string().min(3),
    points: z.number().int().min(1).max(10),
    source_ref: z.string().default(""),
  })
  .superRefine((t, ctx) => {
    const bad = (m: string) => ctx.addIssue({ code: "custom", message: m });
    const k = t.answer_key;
    if (t.type === "single_choice" && !(typeof k === "number" && k >= 0 && k < t.options.length)) bad("single_choice: answer_key нұсқа индексі болуы керек");
    if ((t.type === "multiple_choice" || t.type === "ordering") && !(Array.isArray(k) && k.every((i) => typeof i === "number" && i < t.options.length)))
      bad(`${t.type}: answer_key индекстер тізімі болуы керек`);
    if (t.type === "matching" && !(k && typeof k === "object" && !Array.isArray(k) && Object.keys(k).length >= 2)) bad("matching: answer_key {сол: оң} болуы керек");
    if (t.type === "fill_blank" && !(Array.isArray(k) && k.length > 0 && k.every((s) => typeof s === "string"))) bad("fill_blank: answer_key жолдар тізімі болуы керек");
  });

export type Task = z.infer<typeof TaskSchema>;

export const GenerationSchema = z.object({
  insufficient_material: z.boolean().default(false),
  note: z.string().default(""),
  tasks: z.array(TaskSchema),
});
export type Generation = z.infer<typeof GenerationSchema>;

export const FeedbackSchema = z.object({
  suggested_score: z.number().int().min(0),
  feedback: z.string().min(3),
});
export type Feedback = z.infer<typeof FeedbackSchema>;

export const WordSchema = z.object({
  known: z.boolean(),
  meaning: z.string().max(400).default(""),
  example: z.string().max(300).default(""),
});
export type WordExplanation = z.infer<typeof WordSchema>;

export const PlanSchema = z.object({
  picks: z.array(z.object({ slug: z.string(), why: z.string().min(5).max(400), step: z.string().min(5).max(300) })).min(1).max(3),
  note: z.string().max(300).default(""),
});

export const CreativeSchema = z.object({
  scores: z.array(z.number().int().min(0).max(2)).length(3),
  comment: z.string().min(5).max(800),
  tip: z.string().max(400).default(""),
});
export type CreativeFeedback = z.infer<typeof CreativeSchema>;

/** What a task set is for: a lesson, a unit summative (БЖБ) or a term summative (ТЖБ). */
export const SET_KINDS = ["lesson", "bzhb", "tzhb"] as const;
export type SetKind = (typeof SET_KINDS)[number];
export const SET_KIND_LABEL: Record<SetKind, { short: string; full: string }> = {
  lesson: { short: "Сабақ", full: "Сабаққа арналған тапсырма" },
  bzhb: { short: "БЖБ", full: "Бөлім бойынша жиынтық бағалау (БЖБ)" },
  tzhb: { short: "ТЖБ", full: "Тоқсан бойынша жиынтық бағалау (ТЖБ)" },
};

/** How a БЖБ/ТЖБ ends: an essay, an analysis task, or whichever the material suits. */
export const FINAL_KINDS = ["auto", "essay", "analysis"] as const;
export type FinalKind = (typeof FINAL_KINDS)[number];
export const FINAL_LABEL: Record<FinalKind, string> = { auto: "ЖИ материалға қарай таңдасын", essay: "Эссе", analysis: "Мәтінді талдау тапсырмасы" };

/** The AI's check of a whole submission: a score and a comment for each open task, and one overall comment. */
export const GradeSchema = z.object({
  tasks: z.array(z.object({ n: z.number().int().min(1), score: z.number().int().min(0), feedback: z.string().min(3).max(600) })),
  summary: z.string().min(5).max(800),
});
export type Grade = z.infer<typeof GradeSchema>;

/** A group lesson from the teacher's topic: for each group a name, an emblem from our icon list, a motto and its own task. */
export const GroupPlanSchema = z.object({
  groups: z
    .array(
      z.object({
        name: z.string().min(2).max(40),
        icon: z.enum(GROUP_ICONS),
        motto: z.string().min(3).max(140),
        task: z.string().min(10).max(400),
      }),
    )
    .min(2)
    .max(8),
});
export type GroupPlan = z.infer<typeof GroupPlanSchema>;

/** A short-term lesson plan (ҚМЖ) built around an approved set: goals, criteria and the lesson stage by stage. */
export const LessonPlanSchema = z.object({
  topic: z.string().min(3).max(200),
  objectives: z.array(z.string().min(5).max(300)).min(1).max(4),
  goals: z.object({ all: z.string().min(5).max(300), most: z.string().min(5).max(300), some: z.string().min(5).max(300) }),
  criteria: z.array(z.string().min(5).max(300)).min(1).max(5),
  language: z.string().min(5).max(400),
  values: z.string().min(5).max(300),
  stages: z
    .array(
      z.object({
        stage: z.string().min(3).max(80),
        minutes: z.number().int().min(1).max(45),
        teacher: z.string().min(10).max(900),
        students: z.string().min(5).max(600),
        assessment: z.string().min(3).max(300),
        resources: z.string().min(2).max(200),
      }),
    )
    .min(3)
    .max(7),
  differentiation: z.string().min(10).max(600),
  reflection: z.string().min(10).max(500),
});
export type LessonPlan = z.infer<typeof LessonPlanSchema>;

/** «Неге қате?»: why the key is right, for a student who missed a closed task. */
export const MistakeSchema = z.object({ explanation: z.string().min(10).max(600) });
export type Mistake = z.infer<typeof MistakeSchema>;

// ---------- studio and lesson helpers ----------
const line = (max: number) => z.string().min(5).max(max);

export const PoemFeedbackSchema = z.object({ praise: line(500), imagery: line(700), advice: line(400) });
export type PoemFeedback = z.infer<typeof PoemFeedbackSchema>;

export const BloomSchema = z.object({
  level: z.enum(["Есте сақтау", "Түсіну", "Қолдану", "Талдау", "Бағалау", "Жасау"]),
  why: line(400),
  better: line(300),
});
export type Bloom = z.infer<typeof BloomSchema>;

export const HuntSchema = z
  .object({ sentences: z.array(line(300)).min(5).max(8), wrong: z.array(z.number().int().min(0)).length(2), fixes: z.array(line(400)).length(2) })
  .refine((h) => h.wrong[0] !== h.wrong[1] && h.wrong.every((i) => i < h.sentences.length), "wrong indexes out of range");
export type Hunt = z.infer<typeof HuntSchema>;

export const QuestionsSchema = z.object({ questions: z.array(line(300)).min(2).max(4) });
export type Questions = z.infer<typeof QuestionsSchema>;

export const MisconceptionsSchema = z.object({ items: z.array(line(500)).min(1).max(4) });
export type Misconceptions = z.infer<typeof MisconceptionsSchema>;

export const AdaptSchema = z.object({ text: z.string().min(40).max(1500) });
export type Adapt = z.infer<typeof AdaptSchema>;

export const CheckSchema = z.object({
  questions: z
    .array(z.object({ q: line(300), options: z.array(z.string().min(1).max(200)).length(4), answer: z.number().int().min(0).max(3) }))
    .length(3),
});
export type Check = z.infer<typeof CheckSchema>;

/** Text read off a photo or a PDF page. Empty when nothing could be read. */
export const PageTextSchema = z.object({ text: z.string().max(30000) });
export type PageText = z.infer<typeof PageTextSchema>;

/** «Ойлан»: three hint steps, from a direction to half a model answer; never the answer itself. */
export const ThinkSchema = z.object({ steps: z.array(z.string().min(10).max(400)).length(3) });
export type Think = z.infer<typeof ThinkSchema>;

/** «Өз мәтініңді талда»: figures of speech found in the student's own text, each with a verbatim quote. */
export const FiguresSchema = z.object({
  items: z.array(z.object({ quote: z.string().min(2).max(120), device: z.enum(["теңеу", "эпитет", "кейіптеу", "метафора", "әсірелеу", "шендестіру", "қайталау"]), why: z.string().min(5).max(300) })).max(6),
  advice: z.string().min(5).max(400),
});
export type Figures = z.infer<typeof FiguresSchema>;

/** «Кейіпкер күнделігі»: what fits the work, what contradicts it, one tip. */
export const DiarySchema = z.object({ matches: z.array(z.string().min(5).max(300)).min(1).max(3), conflicts: z.array(z.string().min(5).max(300)).max(3), advice: z.string().min(5).max(400) });
export type Diary = z.infer<typeof DiarySchema>;

/** «Дәлел ізде»: how far the library summary backs a student's claim, with verbatim snippets. */
export const EvidenceSchema = z.object({
  verdict: z.enum(["supported", "partly", "unsupported"]),
  evidence: z.array(z.object({ quote: z.string().min(5).max(300), why: z.string().min(5).max(300) })).max(3),
  counter: z.array(z.string().min(5).max(300)).max(2),
  next: z.string().min(5).max(400),
});
export type Evidence = z.infer<typeof EvidenceSchema>;

/** Апталық рефлексия: praise in the student's own words and one small task for next week. */
export const ReflectSchema = z.object({ praise: z.string().min(5).max(300), task: z.string().min(5).max(300), why: z.string().min(5).max(300) });
export type Reflect = z.infer<typeof ReflectSchema>;

/** The teacher's own criterion turned into descriptors whose points add up to the task's points. */
export const rubricSchema = (points: number) =>
  z.object({ descriptors: z.array(z.object({ text: z.string().min(3).max(200), points: z.number().int().min(1).max(10) })).min(1).max(5) })
    .refine((r) => r.descriptors.reduce((s, d) => s + d.points, 0) === points, { message: `дескриптор балдарының қосындысы ${points} болуы керек` });
export type RubricAi = { descriptors: { text: string; points: number }[] };

/** Similar open answers in groups; one comment and score per group. */
export const ClustersSchema = z.object({
  groups: z.array(z.object({ label: z.string().min(2).max(120), members: z.array(z.number().int().min(0)).min(1), comment: z.string().min(5).max(500), score: z.number().int().min(0).max(100) })).min(1).max(6),
});
export type Clusters = z.infer<typeof ClustersSchema>;

/** The AI's second look at a generated set: what to fix before giving it to a class. */
export const ReviewSchema = z.object({
  verdict: z.string().min(5).max(400),
  items: z.array(z.object({ task: z.number().int().min(1).max(30), level: z.enum(["error", "warn"]), issue: z.string().min(5).max(400), fix: z.string().min(3).max(400) })).max(12),
});
export type Review = z.infer<typeof ReviewSchema>;

export const LettersSchema = z.object({ letters: z.array(z.string().min(20).max(900)).min(1).max(60) });
export type Letters = z.infer<typeof LettersSchema>;
