// Kazakh speech. Server-only; keys live in env, never in code. Without a key the voice buttons are hidden.
//   AZURE_SPEECH_KEY + AZURE_SPEECH_REGION → Azure Speech (kk-KZ neural voices, free tier 0.5M characters a month)
//   ELEVENLABS_API_KEY                     → ElevenLabs (paid), used only when Azure is not set
// Every text is spoken once: the MP3 is kept in tts_cache (and work overviews in work_audio), so a
// repeated answer or a second listener costs nothing.
import "server-only";
import { createHash } from "node:crypto";
import { sql } from "./db";

const env = (name: string) => process.env[name]?.trim() || undefined;
const azure = () => (env("AZURE_SPEECH_KEY") && env("AZURE_SPEECH_REGION") ? { key: env("AZURE_SPEECH_KEY")!, region: env("AZURE_SPEECH_REGION")! } : null);
export const ttsReady = () => Boolean(azure() || env("ELEVENLABS_API_KEY"));

export type Voice = "elder" | "man" | "woman" | "narrator";

// Azure has two Kazakh voices; the elder and the narrator are Daulet, slower and lower.
const AZURE_VOICE: Record<Voice, { name: string; rate: string; pitch: string }> = {
  elder: { name: env("AZURE_SPEECH_VOICE_MAN") ?? "kk-KZ-DauletNeural", rate: "-10%", pitch: "-8%" },
  man: { name: env("AZURE_SPEECH_VOICE_MAN") ?? "kk-KZ-DauletNeural", rate: "0%", pitch: "0%" },
  woman: { name: env("AZURE_SPEECH_VOICE_WOMAN") ?? "kk-KZ-AigulNeural", rate: "0%", pitch: "0%" },
  narrator: { name: env("AZURE_SPEECH_VOICE_MAN") ?? "kk-KZ-DauletNeural", rate: "-5%", pitch: "-3%" },
};

// ElevenLabs premade voices, available on every account; ELEVENLABS_VOICE_* overrides them.
const ELEVEN_VOICE: Record<Voice, string> = {
  elder: env("ELEVENLABS_VOICE_ELDER") ?? "pqHfZKP75CvOlQylNhV4",
  man: env("ELEVENLABS_VOICE_MAN") ?? "nPczCjzI2devNBz1zQrb",
  woman: env("ELEVENLABS_VOICE_WOMAN") ?? "XrExE9yKIg1WjnnlVkGX",
  narrator: env("ELEVENLABS_VOICE_NARRATOR") ?? "onwK4e9ZLuTAKqWW03F9",
};

// From the character description alone (characters.ts): a girl, a wife or a mother speaks in a woman's voice.
const WOMAN = /қыз|ару|ана\b|анасы|әйел|сұлу|сүйіктісі|қалыңдығы|жары|келін|апа/i;
const ELDER = /абай|әкесі|бай\b|хан\b|ақсақал|қарт|би\b|ақын/i;
export const voiceFor = (name: string, who: string): Voice => (WOMAN.test(`${name} ${who}`) ? "woman" : ELDER.test(`${name} ${who}`) ? "elder" : "man");

export class TtsError extends Error {}

const xml = (t: string) => t.replace(/[<>&"']/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&apos;" })[c]!);

export function ssml(text: string, voice: Voice) {
  const v = AZURE_VOICE[voice];
  return `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="kk-KZ"><voice name="${v.name}"><prosody rate="${v.rate}" pitch="${v.pitch}">${xml(text)}</prosody></voice></speak>`;
}

async function fetchOrFail(url: string, init: RequestInit) {
  const res = await fetch(url, { ...init, signal: AbortSignal.timeout(60_000) }).catch((e) => {
    throw new TtsError(String(e));
  });
  if (!res.ok) throw new TtsError(`${res.status} ${await res.text()}`);
  return res.arrayBuffer();
}

/** MP3 of the text from the configured provider, never cached: use speakOnce. */
async function synthesize(text: string, voice: Voice, quality: "fast" | "best"): Promise<ArrayBuffer> {
  const a = azure();
  if (a)
    return fetchOrFail(`https://${a.region}.tts.speech.microsoft.com/cognitiveservices/v1`, {
      method: "POST",
      headers: { "Ocp-Apim-Subscription-Key": a.key, "Content-Type": "application/ssml+xml", "X-Microsoft-OutputFormat": "audio-24khz-48kbitrate-mono-mp3", "User-Agent": "adebietlab" },
      body: ssml(text, voice),
    });
  const key = env("ELEVENLABS_API_KEY");
  if (!key) throw new TtsError("Дауыс бапталмаған.");
  const model = quality === "best" ? (env("ELEVENLABS_MODEL_BEST") ?? "eleven_v3") : (env("ELEVENLABS_MODEL") ?? "eleven_v4_turbo");
  return fetchOrFail(`https://api.elevenlabs.io/v1/text-to-speech/${ELEVEN_VOICE[voice]}?output_format=mp3_44100_64`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "xi-api-key": key },
    body: JSON.stringify({ text, model_id: model, language_code: "kk" }),
  });
}

const hashOf = (text: string, voice: Voice) => createHash("sha256").update(`${azure() ? "azure" : "eleven"}|${voice}|${text.trim()}`).digest("hex");

/** A kept MP3 for this exact text and voice, if one was made before. */
export async function cachedSpeech(text: string, voice: Voice): Promise<Uint8Array | null> {
  const [r] = await sql<{ mp3: Buffer }[]>`select mp3 from tts_cache where hash = ${hashOf(text, voice)}`;
  return r ? new Uint8Array(r.mp3) : null;
}

/** Speaks the text once and keeps it; the same text later comes from the cache. Old entries go after 60 days. */
export async function speakOnce(text: string, voice: Voice, quality: "fast" | "best" = "fast"): Promise<Uint8Array> {
  const kept = await cachedSpeech(text, voice);
  if (kept) return kept;
  const mp3 = new Uint8Array(await synthesize(text, voice, quality));
  await sql`delete from tts_cache where created_at < now() - interval '60 days'`;
  await sql`insert into tts_cache (hash, mp3) values (${hashOf(text, voice)}, ${mp3}) on conflict do nothing`;
  return mp3;
}
