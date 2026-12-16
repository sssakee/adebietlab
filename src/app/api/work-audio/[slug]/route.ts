import { getUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import { aiUsedToday, logAiRequest, STUDENT_LIMIT } from "@/lib/ai-quota";
import { speak, TtsError, ttsReady } from "@/lib/tts";

// Audio overview of a work: the library summary (our own text, never the work itself) read aloud.
// Made once and kept in work_audio; only the first listener's request counts toward their AI limit.
const fail = (error: string, status: number) => Response.json({ error }, { status });

export async function GET(_: Request, ctx: RouteContext<"/api/work-audio/[slug]">) {
  const user = await getUser();
  if (!user) return fail("Кіру керек.", 401);
  const { slug } = await ctx.params;
  const [w] = await sql<{ id: string; title: string; author: string; summary: string; mp3: Buffer | null }[]>`
    select w.id, w.title, w.author, w.summary, a.mp3 from works w left join work_audio a on a.work_id = w.id where w.slug = ${slug}`;
  if (!w || w.summary.length < 80) return fail("Бұл шығарманың шолуы жоқ.", 404);
  const send = (mp3: Uint8Array) => new Response(new Uint8Array(mp3), { headers: { "Content-Type": "audio/mpeg", "Cache-Control": "private, max-age=86400" } });
  if (w.mp3) return send(w.mp3);
  if (!ttsReady()) return fail("Дауыс бапталмаған.", 503);
  if (user.role === "student" && (await aiUsedToday(user.id)) >= STUDENT_LIMIT) return fail(`Бүгінгі ${STUDENT_LIMIT} ЖИ сұрағының шегі бітті.`, 429);
  try {
    const mp3 = new Uint8Array(await speak(`«${w.title}». ${w.author}.\n\n${w.summary.slice(0, 2500)}`, "narrator", "best"));
    if (user.role === "student") await logAiRequest(user.id);
    await sql`insert into work_audio (work_id, mp3) values (${w.id}, ${mp3}) on conflict do nothing`;
    return send(mp3);
  } catch (e) {
    console.error(e);
    return fail(e instanceof TtsError ? "Дауыс қазір жауап бермеді. Сәлден кейін қайта көр." : "Қате шықты.", 502);
  }
}
