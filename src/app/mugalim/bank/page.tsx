import Link from "next/link";
import { FileDown, Printer } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { sql } from "@/lib/db";
import { Muiz } from "@/components/Ornament";
import { PageHead } from "@/components/PageHead";
import { SET_KIND_LABEL, SET_KINDS, type SetKind } from "@/lib/ai/schemas";

export const metadata = { title: "Тапсырмалар банкі" };

const FILTERS = [["", "Барлығы"], ["approved", "Бекітілген"], ["draft", "Жоба"]] as const;
const KIND_TAB: Record<SetKind, string> = { lesson: "Сабақ тапсырмалары", bzhb: "БЖБ", tzhb: "ТЖБ" };

export default async function Bank({ searchParams }: PageProps<"/mugalim/bank">) {
  const u = await requireRole("teacher");
  const sp = await searchParams;
  const status = FILTERS.some(([v]) => v && v === sp.s) ? String(sp.s) : "";
  const kind = SET_KINDS.find((k) => k === sp.k) ?? "";
  const q = (Array.isArray(sp.q) ? sp.q[0] : sp.q ?? "").trim();
  // An inclusive version is shown on its main set's card, not as a set of its own.
  const sets = await sql<{ id: string; title: string; method: string; grade: number; level: string; status: string; kind: SetKind; inclusive: boolean; n: number; assigned: number; created: string; child: string | null }[]>`
    select ts.id, ts.title, m.name as method, ts.grade, ts.level, ts.status, ts.kind, ts.inclusive, to_char(ts.created_at, 'DD.MM.YYYY') as created,
      (select count(*)::int from tasks where set_id = ts.id) as n,
      (select count(distinct class_id)::int from assignments where set_id = ts.id) as assigned,
      (select c.status from task_sets c where c.parent_id = ts.id limit 1) as child
    from task_sets ts join methods m on m.id = ts.method_id
    where ts.teacher_id = ${u.id} and ts.parent_id is null order by ts.created_at desc`;
  const ofKind = sets.filter((s) => !kind || s.kind === kind);
  const shown = ofKind.filter((s) => (!status || s.status === status) && (!q || s.title.toLowerCase().includes(q.toLowerCase())));
  const all = (f: string, v: string) => `/mugalim/bank/zhukteu?${new URLSearchParams({ f, v, ...(kind && { k: kind }), ...(status && { s: status }), ...(q && { q }) })}`;
  const query = (o: Record<string, string>) => ({ query: Object.fromEntries(Object.entries({ k: kind, s: status, q, ...o }).filter(([, v]) => v)) });
  return (
    <div className="flex flex-col gap-6">
      <PageHead title="Тапсырмалар банкі" sub="Бекітілген жинақты кез келген сыныпқа беруге болады." stats={[["Жинақ", sets.length], ["БЖБ", sets.filter((s) => s.kind === "bzhb").length], ["ТЖБ", sets.filter((s) => s.kind === "tzhb").length]]}>
        <div className="flex flex-wrap gap-2">
          <Link href="/mugalim/bank/ortaq" data-nav="forward" className="btn-ghost">Мектептің ортақ банкі</Link>
          <Link href="/mugalim/zhasau" className="btn-gold">Жаңа жинақ</Link>
        </div>
      </PageHead>
      {sp.deleted && <p role="status" className="rounded-2xl bg-green-soft p-3 font-bold text-green-ink">✓ Жинақ жойылды</p>}
      {sets.length > 0 && (
        <nav aria-label="Жұмыс түрі" className="flex gap-1 overflow-x-auto rounded-2xl bg-surface p-1.5 shadow-sm">
          {(["", ...SET_KINDS] as const).map((k) => (
            <Link key={k} href={query({ k, s: "", q: "" })} aria-current={kind === k ? "page" : undefined}
              className="flex min-h-12 shrink-0 items-center gap-2 rounded-xl px-4 font-bold text-muted transition-colors hover:bg-soft aria-[current=page]:bg-primary aria-[current=page]:text-on-color">
              {k ? KIND_TAB[k] : "Барлығы"}
              <span className="num rounded-full bg-soft px-2 text-xs text-ink">{k ? sets.filter((s) => s.kind === k).length : sets.length}</span>
            </Link>
          ))}
        </nav>
      )}
      {sets.length > 0 && (
        <section className="card flex flex-wrap items-center gap-3 p-4" aria-label="Сүзгі">
          <nav aria-label="Күйі" className="flex flex-wrap gap-2">
            {FILTERS.map(([v, label]) => (
              <Link key={v} href={query({ s: v })} aria-current={status === v ? "true" : undefined} className="chip min-h-10 px-4 text-sm aria-[current=true]:border-primary aria-[current=true]:bg-accent-soft aria-[current=true]:text-primary-dark">
                {label}
              </Link>
            ))}
          </nav>
          <form role="search" className="flex w-full min-w-0 gap-2 sm:w-auto sm:flex-1">
            {kind && <input type="hidden" name="k" value={kind} />}
            {status && <input type="hidden" name="s" value={status} />}
            <label htmlFor="bq" className="sr-only">Жинақ атауы бойынша іздеу</label>
            <input id="bq" name="q" defaultValue={q} placeholder="Атауы бойынша іздеу…" className="field min-w-0 py-2" />
            <button className="btn-ghost shrink-0 px-4">Іздеу</button>
          </form>
          <p className="w-full text-sm text-muted" role="status">Табылды: <b className="num text-ink">{shown.length}</b> / {ofKind.length}</p>
          {shown.length > 0 && (
            <div className="flex w-full flex-wrap items-center gap-2 border-t-2 border-line pt-3">
              <span className="text-sm font-bold">Табылғанның бәрін бір файлмен сақтау:</span>
              <a href={all("pdf", "oqushy")} target="_blank" rel="noopener" className="btn-ghost min-h-11 gap-2 px-4 text-sm"><Printer className="size-4" aria-hidden="true" /> PDF: оқушы парағы</a>
              <a href={all("pdf", "mugalim")} target="_blank" rel="noopener" className="btn-ghost min-h-11 gap-2 px-4 text-sm"><Printer className="size-4" aria-hidden="true" /> PDF: жауаптарымен</a>
              <a href={all("docx", "mugalim")} className="btn-ghost min-h-11 gap-2 px-4 text-sm"><FileDown className="size-4" aria-hidden="true" /> Word</a>
            </div>
          )}
        </section>
      )}
      {shown.length ? (
        <ul className="rise grid gap-4 lg:grid-cols-2">
          {shown.map((s) => (
            <li key={s.id}>
              <Link href={`/mugalim/bank/${s.id}`} data-nav="forward" className="card flex h-full flex-col gap-2 p-5">
                <span className="flex flex-wrap gap-2">
                  <span className={`tag ${s.status === "approved" ? "bg-green-soft text-green-ink" : "bg-gold-soft text-ink"}`}>{s.status === "approved" ? "Бекітілген" : "Жоба"}</span>
                  <span className="tag bg-violet-soft text-violet">{s.method}</span>
                  {s.kind !== "lesson" && <span className="tag bg-accent-soft text-primary-dark">{SET_KIND_LABEL[s.kind].short}</span>}
                  {s.inclusive && <span className="tag bg-soft text-ink">Инклюзивті</span>}
                  {s.child && <span className="tag bg-soft text-ink">+ инклюзивті нұсқа{s.child === "draft" && " (жоба)"}</span>}
                </span>
                <span className="text-lg font-bold">{s.title}</span>
                <span className="text-sm text-muted">{s.grade}-сынып · {s.kind === "lesson" ? `${s.level} деңгей` : "аралас деңгей"} · {s.n} тапсырма · {s.created}{s.assigned > 0 && ` · сыныпқа берілген: ${s.assigned}`}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <div className="card flex flex-col items-center gap-3 py-12 text-center text-muted">
          <Muiz className="w-16 text-gold" />
          {sets.length ? (kind && !ofKind.length ? `${KIND_TAB[kind]} әзірге жоқ. «Жаңа жинақ» бетінде жұмыс түрін таңдап жасаңыз.` : "Бұл сүзгі бойынша жинақ табылмады.") : "Әзірге жинақ жоқ."}
        </div>
      )}
    </div>
  );
}
