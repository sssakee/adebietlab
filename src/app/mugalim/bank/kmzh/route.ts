import { getUser } from "@/lib/auth";
import { LessonPlanSchema } from "@/lib/ai/schemas";
import { lessonPlanSheet, sheetDocx, sheetHtml } from "@/lib/sheet-export";

// POST /mugalim/bank/kmzh (form: plan=<json>, grade, f=docx|pdf) — the ҚМЖ the page just made, as Word or a print page.
// The plan is not stored, so the page sends it back; it is checked like any AI answer.
export async function POST(req: Request) {
  const u = await getUser();
  if (u?.role !== "teacher") return new Response("Кіру керек.", { status: 401 });
  const f = await req.formData();
  let plan;
  try {
    plan = LessonPlanSchema.parse(JSON.parse(String(f.get("plan") ?? "")));
  } catch {
    return new Response("Жоспар оқылмады. Бетті жаңартып, қайта жасаңыз.", { status: 400, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
  const grade = Math.max(5, Math.min(11, Number(f.get("grade")) || 7));
  const blocks = lessonPlanSheet(plan, grade);
  const name = `ҚМЖ - ${plan.topic}`.replace(/[^\p{L}\p{N} «»_-]/gu, "").trim().slice(0, 80);
  if (f.get("f") === "docx")
    return new Response(new Uint8Array(sheetDocx(blocks)), {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "Content-Disposition": `attachment; filename="kmzh.docx"; filename*=UTF-8''${encodeURIComponent(name)}.docx`,
        "Cache-Control": "no-store",
      },
    });
  return new Response(sheetHtml(name, blocks), { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
}
