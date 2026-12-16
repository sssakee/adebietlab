// Kazakh speech from ElevenLabs. Server-only; the key lives in ELEVENLABS_API_KEY, never in code.
// Without a key the voice buttons are hidden (ttsReady), so the site works the same as before.
import "server-only";

const env = (name: string) => process.env[name]?.trim() || undefined;
export const ttsReady = () => Boolean(env("ELEVENLABS_API_KEY"));

// Premade voices, available on every account; ELEVENLABS_VOICE_* overrides them.
export const VOICES = {
  elder: env("ELEVENLABS_VOICE_ELDER") ?? "pqHfZKP75CvOlQylNhV4", // wise, older man: Абай, ақсақалдар
  man: env("ELEVENLABS_VOICE_MAN") ?? "nPczCjzI2devNBz1zQrb", // батырлар, жігіттер
  woman: env("ELEVENLABS_VOICE_WOMAN") ?? "XrExE9yKIg1WjnnlVkGX", // аналар, арулар
  narrator: env("ELEVENLABS_VOICE_NARRATOR") ?? "onwK4e9ZLuTAKqWW03F9", // шығарма шолуы
} as const;
export type Voice = keyof typeof VOICES;

// From the character description alone (characters.ts): a girl, a wife or a mother speaks in a woman's voice.
const WOMAN = /қыз|ару|ана\b|анасы|әйел|сұлу|сүйіктісі|қалыңдығы|жары|келін|апа/i;
const ELDER = /абай|әкесі|бай\b|хан\b|ақсақал|қарт|би\b|ақын/i;
export const voiceFor = (name: string, who: string): Voice => (WOMAN.test(`${name} ${who}`) ? "woman" : ELDER.test(`${name} ${who}`) ? "elder" : "man");

export class TtsError extends Error {}

/** MP3 of the text. Turbo for the interview (answers in under a second), the full model for a kept summary. */
export async function speak(text: string, voice: Voice, quality: "fast" | "best" = "fast"): Promise<ArrayBuffer> {
  const key = env("ELEVENLABS_API_KEY");
  if (!key) throw new TtsError("Дауыс бапталмаған.");
  const model = quality === "best" ? (env("ELEVENLABS_MODEL_BEST") ?? "eleven_v3") : (env("ELEVENLABS_MODEL") ?? "eleven_v4_turbo");
  const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${VOICES[voice]}?output_format=mp3_44100_64`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "xi-api-key": key },
    body: JSON.stringify({ text, model_id: model, language_code: "kk" }),
    signal: AbortSignal.timeout(60_000),
  }).catch((e) => {
    throw new TtsError(String(e));
  });
  if (!res.ok) throw new TtsError(`${res.status} ${await res.text()}`);
  return res.arrayBuffer();
}
