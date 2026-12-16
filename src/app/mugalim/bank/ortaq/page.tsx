import Link from "next/link";
import { Copy, Heart } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { sql } from "@/lib/db";
import { PageHead } from "@/components/PageHead";
import { Submit } from "@/components/Submit";
import { SET_KIND_LABEL, type SetKind } from "@/lib/ai/schemas";
import { copySet, likeSet } from "../../actions";

export const metadata = { title: "Ортақ банк" };

type Row = { id: string; title: string; grade: number; kind: SetKind; level: string; method: string; author: string; mine: boolean; n: number; likes: number; liked: boolean; work: string | null; objective: string };

export default async function SharedBank({ searchParams }: PageProps<"/mugalim/bank/ortaq">) {
  const u = await requireRole("teacher");
  const sp = await searchParams;
  const grade = Number(sp.g) || null;
  const q = String(sp.q ?? "").trim().toLowerCase();
  const rows = await sql<Row[]>`
    select ts.id, ts.title, ts.grade, ts.kind, ts.level, ts.objective, m.name as method, p.full_name as author, ts.teacher_id = ${u.id} as mine, w.title as work,
      (select count(*)::int from tasks where set_id = ts.id) as n,
      (select count(*)::int from set_likes where set_id = ts.id) as likes,
      exists (select 1 from set_likes where set_id = ts.id and teacher_id = ${u.id}) as liked
    from task_sets ts join methods m on m.id = ts.method_id join profiles p on p.id = ts.teacher_id left join works w on w.id = ts.work_id
    where ts.shared and ts.status = 'approved' and ts.parent_id is null
    order by likes desc, ts.created_at desc limit 200`;
  const shown = rows.filter((r) => (!grade || r.grade === grade) && (!q || `${r.title} ${r.work ?? ""} ${r.objective}`.toLowerCase().includes(q)));
  const grades = [...new Set(rows.map((r) => r.grade))].sort((a, b) => a - b);
  return (
    <div className="flex flex-col gap-6">
      <PageHead title="Ортақ банк" sub="Әріптестер бөліскен бекітілген жинақтар. Көшірмесі сіздің банкіңізге жоба болып түседі: тексеріп, өз сыныбыңызға бейімдейсіз." stats={[["Жинақ", rows.length], ["Авторлар", new Set(rows.map((r) => r.author)).size]]}>
        <Link href="/mugalim/bank" data-nav="back" className="btn-ghost">Менің банкім</Link>
      </PageHead>
      <form className="card flex flex-wrap items-end gap-3" role="search">
        <div className="min-w-0 flex-1">
          <label htmlFor="q" className="label">Іздеу</label>
          <input id="q" name="q" defaultValue={q} className="field" placeholder="Шығарма, тақырып, оқу мақсаты" />
        </div>
        <div>
          <label htmlFor="g" className="label">Сынып</label>
          <select id="g" name="g" defaultValue={grade ?? ""} className="field">
            <option value="">Барлығы</option>
            {grades.map((g) => <option key={g} value={g}>{g}-сынып</option>)}
          </select>
        </div>
        <button className="btn-primary h-12 px-6">Көрсету</button>
      </form>
      {shown.length ? (
        <ul className="grid gap-4 md:grid-cols-2">
          {shown.map((r) => (
            <li key={r.id} className="card flex flex-col gap-3">
              <div className="flex flex-wrap gap-2">
                <span className="tag bg-accent-soft text-primary-dark">{r.grade}-сынып</span>
                <span className="tag bg-soft text-ink">{SET_KIND_LABEL[r.kind].short}</span>
                {r.mine && <span className="tag bg-gold-soft text-ink">менікі</span>}
              </div>
              <h2 className="text-lg font-bold">{r.title}</h2>
              <p className="text-sm text-muted">{r.method} · Тапсырма саны: {r.n} · Авторы: {r.author}</p>
              {r.objective && <p className="text-sm">Оқу мақсаты: {r.objective}</p>}
              <div className="mt-auto flex flex-wrap items-center gap-2 pt-2">
                {!r.mine && (
                  <form action={copySet.bind(null, r.id)}>
                    <Submit className="btn-primary min-h-11 gap-2 px-4 text-sm"><Copy className="size-4" aria-hidden="true" /> Өз банкіме көшіру</Submit>
                  </form>
                )}
                {r.mine ? (
                  <Link href={`/mugalim/bank/${r.id}`} data-nav="forward" className="btn-ghost min-h-11 px-4 text-sm">Ашу</Link>
                ) : (
                  <form action={likeSet.bind(null, r.id)}>
                    <Submit className={`btn-ghost min-h-11 gap-2 px-4 text-sm ${r.liked ? "text-red-ink" : ""}`}>
                      <Heart className={`size-4 ${r.liked ? "fill-current" : ""}`} aria-hidden="true" /> Пайдалы болды
                    </Submit>
                  </form>
                )}
                <span className="num ml-auto text-sm font-bold text-muted" aria-label="Пайдалы деп белгілегендер">♥ {r.likes}</span>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="card text-muted">{rows.length ? "Сүзгіге сай жинақ жоқ." : "Ортақ банк әзірге бос. Бекітілген жинағыңыздың бетінде «Ортақ банкке қою» батырмасын басыңыз."}</p>
      )}
    </div>
  );
}
