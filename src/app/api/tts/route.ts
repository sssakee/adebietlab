import { z } from "zod";
import { getUser } from "@/lib/auth";
import { aiUsedToday, logAiRequest, STUDENT_LIMIT } from "@/lib/ai-quota";
import { findSpeaker } from "@/lib/personas";
import { cachedSpeech, speakOnce, TtsError, ttsReady, voiceFor } from "@/lib/tts";

// «Абаймен бір кеш»: the character's last answer read aloud. The text is the AI's answer from the
// browser, so it is capped. A text spoken before comes from the cache for free; a new one counts
// toward the student's shared daily AI limit.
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
  const voice = voiceFor(s.name, s.who);
  const send = (mp3: Uint8Array) => new Response(new Uint8Array(mp3), { headers: { "Content-Type": "audio/mpeg", "Cache-Control": "private, max-age=86400" } });
  const kept = await cachedSpeech(body.data.text, voice);
  if (kept) return send(kept);
  if ((await aiUsedToday(user.id)) >= STUDENT_LIMIT) return fail(`Бүгінгі ${STUDENT_LIMIT} сұрақ шегі бітті. Ертең қайта кел!`, 429);
  try {
    const mp3 = await speakOnce(body.data.text, voice);
    await logAiRequest(user.id);
    return send(mp3);
  } catch (e) {
    console.error(e);
    return fail(e instanceof TtsError ? "Дауыс қазір жауап бермеді. Мәтінін оқи бер." : "Қате шықты.", 502);
  }
}
