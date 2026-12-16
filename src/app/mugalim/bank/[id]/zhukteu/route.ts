import { getUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import type { Task } from "@/lib/ai/schemas";
import QRCode from "qrcode";
import { buildSheet, sheetDocx, sheetHtml, type Block, type SheetSet } from "@/lib/sheet-export";

// GET /mugalim/bank/<id>/zhukteu?f=docx|pdf&v=oqushy|mugalim[&a=<assignment>] — the set as a paper: Word file,
// or a print page saved as PDF. With a=, the student's paper carries a QR code to that assignment on the site.
export async function GET(req: Request, { params }: RouteContext<"/mugalim/bank/[id]/zhukteu">) {
  const u = await getUser();
  if (u?.role !== "teacher") return new Response("Кіру керек.", { status: 401 });
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) return new Response("Табылмады.", { status: 404 });
  const q = new URL(req.url).searchParams;
  const teacher = q.get("v") === "mugalim";
  const [set] = await sql<SheetSet[]>`
    select ts.title, ts.kind, ts.grade, ts.level, ts.objective, ts.material_text, ts.inclusive,
      case when w.id is null then null else w.author || ', «' || w.title || '»' end as work_title
    from task_sets ts left join works w on w.id = ts.work_id where ts.id = ${id} and ts.teacher_id = ${u.id}`;
  if (!set) return new Response("Табылмады.", { status: 404 });
  const tasks = await sql<Task[]>`select type, prompt, options, answer_key, criteria, points, source_ref from tasks where set_id = ${id} order by position`;
  const blocks: Block[] = buildSheet(set, tasks, teacher);
  const a = q.get("a");
  if (a && /^[0-9a-f-]{36}$/.test(a) && !teacher) {
    const [own] = await sql`select 1 from assignments x join classes c on c.id = x.class_id where x.id = ${a} and x.set_id = ${id} and c.teacher_id = ${u.id}`;
    if (own) {
      const url = `${new URL(req.url).origin}/oqushy/tapsyrmalar/${a}`;
      blocks.splice(1, 0, { t: "qr", url, svg: await QRCode.toString(url, { type: "svg", margin: 1, errorCorrectionLevel: "M" }) });
    }
  }
  const name = `${set.title}${teacher ? " - жауаптар" : ""}`.replace(/[^\p{L}\p{N} «»_-]/gu, "").trim().slice(0, 80) || "tapsyrmalar";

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
