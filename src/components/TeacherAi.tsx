"use client";
import { useState, useTransition } from "react";
import { Lightbulb, LoaderCircle, MessageCircleQuestion, Microscope } from "lucide-react";
import { defenseQuestions, lessonHook, misconceptionReport } from "@/app/mugalim/actions";

type Ai = { data: { questions?: string[]; items?: string[] } } | { error: string } | null;

function Result({ r, ordered = true }: { r: Ai; ordered?: boolean }) {
  if (!r) return null;
  if ("error" in r) return <p role="alert" className="mt-3 font-bold text-red-ink">{r.error}</p>;
  const list = r.data.questions ?? r.data.items ?? [];
  const L = ordered ? "ol" : "ul";
  return (
    <L className={`rise mt-4 flex flex-col gap-2 pl-5 ${ordered ? "list-decimal" : "list-disc"}`} aria-live="polite">
      {list.map((x) => <li key={x}>{x}</li>)}
    </L>
  );
}

function Run({ pending, children, onClick }: { pending: boolean; children: React.ReactNode; onClick: () => void }) {
  return (
    <button type="button" className="btn-primary h-12 px-6" disabled={pending} onClick={onClick}>
      {pending && <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />} {children}
    </button>
  );
}

/** «Ой қозғау»: three problem questions for the start of a lesson. */
export function HookTool({ works, grade }: { works: { slug: string; title: string }[]; grade: number }) {
  const [slug, setSlug] = useState(works[0]?.slug ?? "");
  const [r, setR] = useState<Ai>(null);
  const [pending, start] = useTransition();
  return (
    <section className="card" aria-labelledby="hook">
      <h2 id="hook" className="flex items-center gap-2 text-xl font-bold"><Lightbulb className="size-6 text-gold-2" aria-hidden="true" /> Сабаққа ой қозғау</h2>
      <p className="mb-4 mt-1 text-sm text-muted">Шығарманы оқушының бүгінгі өмірімен байланыстыратын 3 проблемалық сұрақ.</p>
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1">
          <label htmlFor="hk" className="label">Шығарма</label>
          <select id="hk" className="field" value={slug} onChange={(e) => setSlug(e.target.value)}>
            {works.map((w) => <option key={w.slug} value={w.slug}>{w.title}</option>)}
          </select>
        </div>
        <Run pending={pending} onClick={() => start(async () => setR(await lessonHook(slug, grade)))}>Сұрақ құру</Run>
      </div>
      <Result r={r} />
    </section>
  );
}

/** The class's most common misunderstandings, from its wrong answers. */
export function MisconTool({ classId }: { classId: string }) {
  const [r, setR] = useState<Ai>(null);
  const [pending, start] = useTransition();
  return (
    <section className="card" aria-labelledby="mis">
      <h2 id="mis" className="flex items-center gap-2 text-xl font-bold"><Microscope className="size-6 text-violet" aria-hidden="true" /> Түсінбеушілік есебі</h2>
      <p className="mb-4 mt-1 text-sm text-muted">ЖИ сыныптың жиі қате жауаптарын қарап, 3 негізгі түсінбеушілікті және сабақта не істеуге болатынын жазады. Оқушы аты ЖИ-ге жіберілмейді.</p>
      <Run pending={pending} onClick={() => start(async () => setR(await misconceptionReport(classId)))}>Есеп жасау</Run>
      <Result r={r} ordered={false} />
    </section>
  );
}

/** Two oral-defence questions on this student's own open answers. */
export function DefenseTool({ subId }: { subId: string }) {
  const [r, setR] = useState<Ai>(null);
  const [pending, start] = useTransition();
  return (
    <section className="card" aria-labelledby="def">
      <h2 id="def" className="flex items-center gap-2 text-xl font-bold"><MessageCircleQuestion className="size-6 text-primary" aria-hidden="true" /> Ауызша қорғау сұрақтары</h2>
      <p className="mb-4 mt-1 text-sm text-muted">Оқушының өз жауабына сүйенген 2 жеке сұрақ: сабақта сұрап, ойын тереңдетіңіз.</p>
      <Run pending={pending} onClick={() => start(async () => setR(await defenseQuestions(subId)))}>Сұрақ құру</Run>
      <Result r={r} />
    </section>
  );
}
