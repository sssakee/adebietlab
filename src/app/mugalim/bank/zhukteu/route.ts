import { getUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import { SET_KINDS, type Task } from "@/lib/ai/schemas";
import { buildSheet, sheetDocx, sheetHtml, type Block, type SheetSet } from "@/lib/sheet-export";

// GET /mugalim/bank/zhukteu?k=&s=&q=&f=docx|pdf&v=oqushy|mugalim — every set the bank shows, one per page, in one file.
export async function GET(req: Request) {
  const u = await getUser();
  if (u?.role !== "teacher") return new Response("Кіру керек.", { status: 401 });
  const q = new URL(req.url).searchParams;
  const teacher = q.get("v") === "mugalim";
  const kind = SET_KINDS.find((k) => k === q.get("k")) ?? null;
  const status = ["approved", "draft"].find((s) => s === q.get("s")) ?? null;
  const like = `%${(q.get("q") ?? "").trim().slice(0, 80).replace(/[\\%_]/g, "\\$&")}%`;
  const sets = await sql<(SheetSet & { id: string })[]>`
    select ts.id, ts.title, ts.kind, ts.grade, ts.level, ts.objective, ts.material_text, ts.inclusive,
      case when w.id is null then null else w.author || ', «' || w.title || '»' end as work_title
    from task_sets ts left join works w on w.id = ts.work_id
    where ts.teacher_id = ${u.id} and ts.parent_id is null
      and (${kind}::text is null or ts.kind = ${kind}) and (${status}::text is null or ts.status = ${status})
      and ts.title ilike ${like}
    order by ts.created_at desc limit 60`;
  if (!sets.length) return new Response("Жинақ табылмады.", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  const tasks = await sql<(Task & { set_id: string })[]>`
    select set_id, type, prompt, options, answer_key, criteria, points, source_ref from tasks
    where set_id in ${sql(sets.map((s) => s.id))} order by set_id, position`;
  const blocks: Block[] = sets.flatMap((s, i) => [
    ...(i ? [{ t: "break" } as const] : []),
    ...buildSheet(s, tasks.filter((t) => t.set_id === s.id), teacher),
  ]);
  const name = `Тапсырмалар банкі${teacher ? " - жауаптар" : ""}`;
  if (q.get("f") === "docx")
    return new Response(new Uint8Array(sheetDocx(blocks)), {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "Content-Disposition": `attachment; filename="tapsyrmalar.docx"; filename*=UTF-8''${encodeURIComponent(name)}.docx`,
        "Cache-Control": "no-store",
      },
    });
  return new Response(sheetHtml(name, blocks), { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
}
