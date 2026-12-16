import Link from "next/link";
import { notFound } from "next/navigation";
import { FileDown, Printer, School, Sparkles, Trash2, UsersRound } from "lucide-react";
import { ReviewTool } from "@/components/GradeTools";
import type { Review } from "@/lib/ai/schemas";
import { requireRole } from "@/lib/auth";
import { UndoBar } from "@/components/UndoBar";
import { sql } from "@/lib/db";
import { teacherClasses } from "@/lib/teacher";
import { SET_KIND_LABEL, TASK_TYPE_LABEL, type SetKind } from "@/lib/ai/schemas";
import type { DbTask } from "@/components/TaskFields";
import { approveSet, assignSet, deleteSet, deleteTask, makeInclusive, shareSet } from "../../actions";
import { AnswerKey } from "@/components/AnswerKey";
import { letter } from "@/lib/task-sheet";
import { EditTask } from "./EditTask";
import { Submit } from "@/components/Submit";
import { LessonPlanMaker } from "@/components/LessonPlanMaker";

export const metadata = { title: "Жинақты қарау" };

export default async function SetPage({ params, searchParams }: PageProps<"/mugalim/bank/[id]">) {
  const u = await requireRole("teacher");
  const { id } = await params;
  const sp = await searchParams;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [set] = await sql<{ id: string; title: string; method: string; grade: number; level: string; status: string; objective: string; material_text: string; ai_generated: boolean; ai_note: string; kind: SetKind; inclusive: boolean; parent_id: string | null; parent_title: string | null; assigned: boolean; shared: boolean; review: (Review & { at?: string }) | null }[]>`
    select ts.*, m.name as method, p.title as parent_title,
      exists (select 1 from assignments a join task_sets x on x.id = a.set_id where x.id = ts.id or x.parent_id = ts.id or x.id = ts.parent_id) as assigned
    from task_sets ts join methods m on m.id = ts.method_id left join task_sets p on p.id = ts.parent_id
    where ts.id = ${id} and ts.teacher_id = ${u.id}`;
  if (!set) notFound();
  const [child] = set.parent_id ? [] : await sql<{ id: string; status: string }[]>`select id, status from task_sets where parent_id = ${id} limit 1`;
  const marked = await sql<{ class_id: string; full_name: string }[]>`
    select m.class_id, p.full_name from class_members m join profiles p on p.id = m.student_id join classes c on c.id = m.class_id
    where c.teacher_id = ${u.id} and m.inclusive order by p.full_name`;
  const tasks = await sql<DbTask[]>`select id, type, prompt, options, answer_key, criteria, points, source_ref from tasks where set_id = ${id} order by position`;
  const classes = await teacherClasses(u.id);
  const draft = set.status === "draft";
  const total = tasks.reduce((s, t) => s + t.points, 0);
  const dl = (f: string, v: string) => `/mugalim/bank/${id}/zhukteu?f=${f}&v=${v}`;

  return (
    <div className="flex flex-col gap-6">
      <header className="card">
        <div className="flex flex-wrap gap-2">
          <span className={`tag ${draft ? "bg-gold-soft text-ink" : "bg-green-soft text-green-ink"}`}>{draft ? "Жоба: оқушыларға көрінбейді" : "Бекітілген"}</span>
          {set.ai_generated && <span className="tag gap-1 bg-violet-soft text-violet"><Sparkles className="size-3.5" aria-hidden="true" /> ЖИ көмегімен жасалды</span>}
          {set.kind !== "lesson" && <span className="tag bg-accent-soft text-primary-dark">{SET_KIND_LABEL[set.kind].full}</span>}
          {set.inclusive && <span className="tag bg-soft text-ink">Инклюзивті нұсқа</span>}
        </div>
        <h1 className="mt-3 text-3xl font-bold">{set.title}</h1>
        <p className="mt-1 text-muted">{set.method} · {set.grade}-сынып · {set.kind === "lesson" ? `${set.level} деңгей` : "аралас деңгей"} · {tasks.length} тапсырма · {total} балл</p>
        {set.objective && <p className="mt-1 text-muted">Оқу мақсаты: {set.objective}</p>}
        {set.ai_note && <p className="mt-3 rounded-2xl bg-soft p-3 text-sm font-medium">{set.ai_note}</p>}
        <details className="mt-3">
          <summary className="cursor-pointer text-sm font-bold text-primary">Материалды көрсету</summary>
          <p className="mt-2 max-h-64 overflow-y-auto whitespace-pre-line rounded-2xl bg-soft p-4 text-sm">{set.material_text}</p>
        </details>
        {tasks.length > 0 && (
          <div className="mt-4 grid gap-3 border-t border-line pt-4 sm:grid-cols-2">
            {([["oqushy", "Оқушы парағы", "тапсырмалар мен жауап жолдары"], ["mugalim", "Мұғалім парағы", "жауаптар, дескриптор, балл кестесі"]] as const).map(([v, label, sub]) => (
              <div key={v} className="flex flex-col gap-2 rounded-2xl bg-soft p-3">
                <p className="text-sm font-bold">{label} <span className="font-medium text-muted">· {sub}</span></p>
                <div className="flex flex-wrap gap-2">
                  <a href={dl("docx", v)} download className="btn-ghost min-h-11 gap-2 px-4 text-sm"><FileDown className="size-4" aria-hidden="true" /> Word</a>
                  <a href={dl("pdf", v)} target="_blank" rel="noopener" className="btn-ghost min-h-11 gap-2 px-4 text-sm"><Printer className="size-4" aria-hidden="true" /> PDF / басып шығару</a>
                </div>
              </div>
            ))}
          </div>
        )}
      </header>
      {tasks.length > 0 && <LessonPlanMaker setId={id} grade={set.grade} />}
      {sp.new && <p role="status" className="rounded-2xl bg-green-soft p-3 font-bold text-green-ink">✓ Инклюзивті нұсқа жасалды. Тексеріп, бекітіңіз.</p>}
      {sp.err && <p role="alert" className="rounded-2xl bg-red-soft p-3 font-bold text-red-ink">{String(sp.err)}</p>}
      <UndoBar teacherId={u.id} tbl="tasks" setId={id} />
      {set.parent_id ? (
        <p className="card flex flex-wrap items-center gap-2 text-sm">
          <UsersRound className="size-5 shrink-0 text-primary" aria-hidden="true" />
          Бұл — <Link href={`/mugalim/bank/${set.parent_id}`} data-nav="back" className="font-bold text-primary underline">«{set.parent_title}»</Link> жинағының инклюзивті нұсқасы. Оны бөлек бермейсіз: негізгі жинақты сыныпқа бергенде инклюзивті деп белгіленген оқушылар осы нұсқаны алады.
        </p>
      ) : !set.inclusive && (
        <section className="card flex flex-wrap items-center justify-between gap-4" aria-labelledby="incl">
          <div className="max-w-2xl">
            <h2 id="incl" className="flex items-center gap-2 text-xl font-bold"><UsersRound className="size-5 text-primary" aria-hidden="true" /> Инклюзивті нұсқа</h2>
            <p className="mt-1 text-sm text-muted">
              {child
                ? child.status === "approved" ? "Дайын. Сыныпқа бергенде инклюзивті деп белгіленген оқушылар осы нұсқаны, қалғандары негізгісін алады." : "Жасалды, бірақ әлі бекітілмеген. Бекітпесеңіз, барлық оқушы негізгі нұсқаны алады."
                : "Сол материал мен оқу мақсаты бойынша жеңілдетілген нұсқа: қысқа шарт, аз нұсқа, тірек сөздер. Оны тек инклюзивті деп белгіленген оқушылар алады."}
            </p>
            <p className="mt-1 text-sm">
              Белгіленген оқушылар: {marked.length ? <b>{marked.map((m) => `${m.full_name} (${classes.find((c) => c.id === m.class_id)?.name ?? ""})`).join(", ")}</b> : <>жоқ. <Link href="/mugalim/synyptar" className="font-bold text-primary underline">«Сыныптарым» бетінде белгілеңіз</Link></>}
            </p>
          </div>
          {child ? (
            <Link href={`/mugalim/bank/${child.id}`} data-nav="forward" className="btn-ghost">Нұсқаны ашу</Link>
          ) : (
            <form action={makeInclusive.bind(null, id)}>
              <Submit className="btn-gold gap-2" disabled={!tasks.length}><Sparkles className="size-4" aria-hidden="true" /> Инклюзивті нұсқасын жасау</Submit>
            </form>
          )}
        </section>
      )}

      {tasks.length > 0 && <ReviewTool setId={id} kept={set.review} />}

      <ol className="flex flex-col gap-4">
        {tasks.map((t, i) => (
          <li key={t.id} className="card">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <p className="text-xs font-bold text-muted">{i + 1}. {TASK_TYPE_LABEL[t.type]} · {t.points} балл{t.source_ref && ` · дереккөзі: ${t.source_ref}`}</p>
              {draft && (
                <form action={deleteTask.bind(null, id, t.id)}>
                  <Submit className="flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm font-bold text-red-ink hover:bg-red-soft">
                    <Trash2 className="size-4" aria-hidden="true" /> Жою
                  </Submit>
                </form>
              )}
            </div>
            <p className="mt-2 text-lg font-bold">{t.prompt}</p>
            {t.options.length > 0 && (
              <ul className="mt-2 flex flex-col gap-1 text-sm">
                {t.options.map((o, j) => <li key={j}><b>{letter(j)})</b> {o}</li>)}
              </ul>
            )}
            <AnswerKey t={t} />
            {draft && <EditTask setId={id} task={t} />}
          </li>
        ))}
      </ol>

      {draft ? (
        <form action={approveSet.bind(null, id)} className="card flex flex-wrap items-center justify-between gap-4">
          <p className="text-muted">Барлық тапсырманы тексердіңіз бе? Бекіткеннен кейін жинақты сыныпқа беруге болады.</p>
          <Submit className="btn-primary h-14 px-8" disabled={!tasks.length}>Бекіту</Submit>
        </form>
      ) : !set.parent_id && (
        <form action={assignSet.bind(null, id)} className="card grid items-end gap-4 md:grid-cols-4">
          <h2 className="text-xl font-bold md:col-span-4">Сыныпқа беру</h2>
          <fieldset>
            <legend className="label">Сынып (бірнешеуін таңдауға болады)</legend>
            <div className="flex flex-wrap gap-2">
              {classes.map((c, i) => (
                <label key={c.id} className="chip min-h-11 cursor-pointer px-4">
                  <input type="checkbox" name="class_id" value={c.id} defaultChecked={i === 0} className="sr-only" />
                  {c.name}
                </label>
              ))}
            </div>
          </fieldset>
          <div>
            <label htmlFor="op" className="label">Ашылатын уақыты (қаласаңыз)</label>
            <input id="op" name="opens_at" type="datetime-local" className="field" />
          </div>
          <div>
            <label htmlFor="due" className="label">Мерзімі</label>
            <input id="due" name="due_at" type="date" className="field" />
          </div>
          <div>
            <label htmlFor="ai" className="label">ЖИ көмекшісінің режимі</label>
            <select id="ai" name="ai_mode" className="field" defaultValue="limited">
              <option value="off">ЖИ-сіз</option>
              <option value="limited">Шектеулі ЖИ</option>
              <option value="full">ЖИ рұқсат етілген</option>
            </select>
          </div>
          <Submit className="btn-primary h-14 px-8" disabled={!classes.length}>Сыныпқа жіберу</Submit>
          {marked.length > 0 && !set.inclusive && (
            <p className="text-sm text-muted md:col-span-4">
              {child?.status === "approved"
                ? "Инклюзивті деп белгіленген оқушылар инклюзивті нұсқаны алады, қалғандары осы жинақты."
                : "Инклюзивті нұсқа бекітілмеген: белгіленген оқушылар да осы жинақты алады, бірақ тапсырмалар оларға ірі әріппен, бір-бірлеп ашылады."}
            </p>
          )}
        </form>
      )}

      {!draft && !set.parent_id && (
        <form action={shareSet.bind(null, id, !set.shared)} className="card flex flex-wrap items-center justify-between gap-4">
          <div className="max-w-2xl">
            <h2 className="flex items-center gap-2 text-xl font-bold"><School className="size-5 text-primary" aria-hidden="true" /> Мектептің ортақ банкі</h2>
            <p className="mt-1 text-sm text-muted">
              {set.shared ? "Жинақ ортақ банкте: әріптестеріңіз оны көріп, өз банкіне көшіре алады. Оқушы деректері бөлісілмейді." : "Әріптестеріңіз жинақты көріп, өз банкіне көшіріп алуы үшін ортақ банкке қойыңыз. Тек тапсырмалар бөлісіледі, оқушы деректері емес."}
            </p>
          </div>
          <Submit className={set.shared ? "btn-ghost" : "btn-gold"}>{set.shared ? "Ортақ банктен алу" : "Ортақ банкке қою"}</Submit>
        </form>
      )}

      {!set.assigned && (
        <form action={deleteSet.bind(null, id)} className="flex justify-end">
          <Submit className="flex min-h-11 items-center gap-1.5 rounded-full px-4 text-sm font-bold text-red-ink hover:bg-red-soft">
            <Trash2 className="size-4" aria-hidden="true" /> Жинақты жою{child && " (инклюзивті нұсқасымен бірге)"}
          </Submit>
        </form>
      )}
    </div>
  );
}
