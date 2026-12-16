import { notFound } from "next/navigation";
import { Bot, Sparkles } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { sql } from "@/lib/db";
import { STATUS, studentAssignments } from "@/lib/queries";
import { ToolLinks } from "@/components/ToolLinks";
import { AI_MODE_LABEL } from "@/lib/ai/prompts/chat";
import { SET_KIND_LABEL, type SetKind } from "@/lib/ai/schemas";
import { formatAnswer, TaskFields, type DbTask } from "@/components/TaskFields";
import { submitAssignment } from "@/app/oqushy/actions";
import { LabHeader } from "../../zertkhana/LabHeader";
import { Submit } from "@/components/Submit";
import { SendingNote } from "@/components/SendingNote";
import { StepByStep } from "@/components/StepByStep";
import { WhyWrong } from "@/components/WhyWrong";
import { Revise } from "@/components/Revise";
import { VoicePlayer } from "@/components/VoiceNote";

export const metadata = { title: "Тапсырма" };

export default async function AssignmentPage({ params }: PageProps<"/oqushy/tapsyrmalar/[id]">) {
  const u = await requireRole("student");
  const { id } = await params;
  const a = (await studentAssignments(u.id, u.class_id)).find((x) => x.id === id);
  if (!a) notFound();

  const header = (
    <LabHeader kicker={`Мұғалім тапсырмасы · ${AI_MODE_LABEL[a.ai_mode]}${a.due_at ? ` · мерзімі ${a.due_at}` : ""}`} title={a.title} back="/oqushy/tapsyrmalar">
      <span className={`tag ${STATUS[a.status].cls}`}>{STATUS[a.status].label}</span>
    </LabHeader>
  );

  if (a.kind === "lab")
    return (
      <div className="flex flex-col gap-6">
        {header}
        <section className="card">
          <h2 className="mb-4 text-xl font-bold">Зертхана құралдары</h2>
          <ToolLinks slug={a.work_slug!} tools={a.lab_tools} className="grid gap-3 sm:grid-cols-2" />
        </section>
      </div>
    );

  const [set] = await sql<{ id: string; ai_generated: boolean; kind: SetKind; inclusive: boolean }[]>`select ts.id, ts.ai_generated, ts.kind, ts.inclusive from assignments a join task_sets ts on ts.id = a.set_id where a.id = ${id}`;
  const tasks = await sql<DbTask[]>`select id, type, prompt, options, answer_key, criteria, points, source_ref from tasks where set_id = ${set.id} order by position`;
  const [sub] = await sql<{ answers: Record<string, unknown>; auto_scores: Record<string, number>; teacher_scores: Record<string, number>; ai_suggestions: Record<string, { feedback?: string }>; feedback: string; used_ai_hint: boolean; ai_graded: boolean; revisions: Record<string, { before_score: number }>; id: string; voice_at: Date | null }[]>`
    select s.id, answers, auto_scores, teacher_scores, ai_suggestions, feedback, used_ai_hint, ai_graded, revisions, v.created_at as voice_at
    from submissions s left join submission_audio v on v.submission_id = s.id where s.assignment_id = ${id} and s.student_id = ${u.id}`;

  return (
    <div className="flex flex-col gap-6">
      {header}
      <div className="flex flex-wrap items-center gap-2">
        {set.kind !== "lesson" && <span className="tag bg-accent-soft text-primary-dark">{SET_KIND_LABEL[set.kind].full}</span>}
        {set.ai_generated && (
          <p className="flex items-center gap-2 text-sm font-bold text-violet">
            <Sparkles className="size-4" aria-hidden="true" /> ЖИ көмегімен жасалды, мұғалім тексеріп бекітті
          </p>
        )}
      </div>
      {sub ? (
        <section className="pop card" aria-labelledby="res">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="res" className="text-2xl font-bold">Нәтижем</h2>
            <span className="num text-2xl font-bold">
              {a.score} / {a.max}
            </span>
          </div>
          {sub.used_ai_hint && (
            <p className="mt-2 flex items-center gap-2 text-sm font-bold text-muted">
              <Bot className="size-4" aria-hidden="true" /> Кеңеспен орындалды
            </p>
          )}
          {sub.feedback && (
            <p className="mt-4 rounded-2xl bg-green-soft p-4 font-medium text-green-ink">
              {sub.ai_graded ? "ЖИ пікірі" : "Мұғалім пікірі"}: {sub.feedback}
            </p>
          )}
          {sub.voice_at && (
            <div className="mt-4 rounded-2xl bg-accent-soft p-4">
              <p className="mb-2 text-sm font-bold">Мұғалімнің дауыстық пікірі</p>
              <VoicePlayer subId={sub.id} stamp={sub.voice_at.toISOString()} />
            </div>
          )}
          {sub.ai_graded && <p className="mt-2 text-xs text-muted">Жұмысыңды ЖИ тексерді, мұғалім нәтижені қарап, қажет болса өзгертеді.</p>}
          <ol className="mt-5 flex flex-col gap-3">
            {tasks.map((t, i) => {
              const got = sub.auto_scores[t.id] ?? sub.teacher_scores[t.id];
              return (
                <li key={t.id} className="rounded-2xl bg-soft p-4">
                  <p className="font-bold">
                    {i + 1}. {t.prompt}
                  </p>
                  <p className="mt-1 text-sm">Жауабым: {formatAnswer(t, sub.answers[t.id])}</p>
                  <p className={`num mt-1 text-sm font-bold ${got === undefined ? "text-muted" : got === t.points ? "text-green-ink" : "text-red-ink"}`}>
                    {got === undefined ? "Мұғалім тексеріп жатыр" : `${got} / ${t.points} балл`}
                  </p>
                  {t.type !== "open" && got !== undefined && got < t.points && <WhyWrong assignmentId={id} taskId={t.id} />}
                  {t.type === "open" && sub.ai_suggestions[t.id]?.feedback && <p className="mt-1 text-sm">{sub.ai_graded ? "ЖИ" : "Пікір"}: {sub.ai_suggestions[t.id].feedback}</p>}
                  {t.type === "open" && sub.revisions[t.id] && (
                    <p className="mt-1 text-sm font-bold text-green-ink">Жақсартылған жауап: бұрын {sub.revisions[t.id].before_score} / {t.points} → қазір {got ?? 0} / {t.points} балл</p>
                  )}
                  {t.type === "open" && sub.ai_graded && !sub.revisions[t.id] && got !== undefined && got < t.points && (
                    <Revise assignmentId={id} taskId={t.id} answer={String(sub.answers[t.id] ?? "")} max={t.points} />
                  )}
                </li>
              );
            })}
          </ol>
        </section>
      ) : (
        // The inclusive version, or a student marked inclusive, gets bigger, roomier text; the marked student also one task at a time.
        <form action={submitAssignment.bind(null, id)} className={`card flex flex-col gap-8 ${set.inclusive || a.inclusive ? "text-lg leading-relaxed" : ""}`}>
          {a.inclusive ? (
            <>
              <p className="rounded-2xl bg-accent-soft p-4 font-medium">Асықпа. Тапсырмалар бір-бірлеп ашылады: біреуін орындап, «Келесі» батырмасын бас. Артқа қайтып, жауабыңды түзете аласың.</p>
              <StepByStep steps={tasks.map((t, i) => <TaskFields key={t.id} t={t} n={i + 1} hint={a.ai_mode === "off" ? undefined : id} />)} footer={<Submit className="btn-primary h-14 px-8">Тапсыру</Submit>} />
            </>
          ) : (
            <>
              {tasks.map((t, i) => (
                <TaskFields key={t.id} t={t} n={i + 1} hint={a.ai_mode === "off" ? undefined : id} />
              ))}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
                <p className="text-sm text-muted">Тапсырғаннан кейін жұмысыңды ЖИ бірден тексеріп, пікір жазады. Мұғалім нәтижені қарап отырады.</p>
                <Submit className="btn-primary h-14 px-8">Тапсыру</Submit>
              </div>
            </>
          )}
          <SendingNote />
        </form>
      )}
    </div>
  );
}
