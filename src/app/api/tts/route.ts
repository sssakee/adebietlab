import { z } from "zod";
import { getUser } from "@/lib/auth";
import { aiUsedToday, logAiRequest, STUDENT_LIMIT } from "@/lib/ai-quota";
import { findSpeaker } from "@/lib/personas";
import { speak, TtsError, ttsReady, voiceFor } from "@/lib/tts";

// «Абаймен бір кеш»: the character's last answer read aloud. The text is the AI's answer from the
// browser, so it is capped and each reading counts toward the student's shared daily AI limit.
const Body = z.object({ text: z.string().min(1).max(700), speaker: z.string().max(80) });
const fail = (error: string, status: number) => Response.json({ error }, { status });

export async function POST(req: Request) {
  const user = await getUser();
  if (user?.role !== "student") return fail("Кіру керек.", 401);
  if (!ttsReady()) return fail("Дауыс бапталмаған.", 503);
  const body = Body.safeParse(await req.json().catch(() => null));
  if (!body.success) return fail("Сұрау дұрыс емес.", 400);
  const s = findSpeaker(body.data.speaker);
  if (!s) return fail("Кейіпкер табылмады.", 404);
  if ((await aiUsedToday(user.id)) >= STUDENT_LIMIT) return fail(`Бүгінгі ${STUDENT_LIMIT} сұрақ шегі бітті. Ертең қайта кел!`, 429);
  try {
    const mp3 = await speak(body.data.text, voiceFor(s.name, s.who));
    await logAiRequest(user.id);
    return new Response(mp3, { headers: { "Content-Type": "audio/mpeg", "Cache-Control": "no-store" } });
  } catch (e) {
    console.error(e);
    return fail(e instanceof TtsError ? "Дауыс қазір жауап бермеді. Мәтінін оқи бер." : "Қате шықты.", 502);
  }
}
