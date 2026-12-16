import { getUser } from "@/lib/auth";
import { sql } from "@/lib/db";

// The teacher's voice comment: only the class's teacher and the student who submitted may play it.
export async function GET(_: Request, ctx: RouteContext<"/api/voice/[subId]">) {
  const user = await getUser();
  if (!user) return new Response(null, { status: 401 });
  const { subId } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/i.test(subId)) return new Response(null, { status: 404 });
  const [v] = await sql<{ audio: Buffer; mime: string }[]>`
    select v.audio, v.mime from submission_audio v
    join submissions s on s.id = v.submission_id join assignments a on a.id = s.assignment_id join classes c on c.id = a.class_id
    where v.submission_id = ${subId} and (s.student_id = ${user.id} or c.teacher_id = ${user.id})`;
  if (!v) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(v.audio), { headers: { "Content-Type": v.mime, "Cache-Control": "private, no-cache" } });
}
