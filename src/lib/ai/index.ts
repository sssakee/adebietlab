// The only place that talks to an AI provider. Server-only.
// Every supported provider speaks the OpenAI-compatible chat API, so one fetch covers them:
//   AI_PROVIDER=gemini  → Google Gemini (free tier, key from aistudio.google.com)
//   AI_PROVIDER=groq    → Groq (free tier, key from console.groq.com)
//   AI_PROVIDER=openai  → any OpenAI-compatible endpoint, set AI_BASE_URL
// AI_MOCK=true skips all of this and returns rule-based demo answers.
import "server-only";
import type { z } from "zod";
import { KZ_STYLE } from "./prompts/style";
import { fixKazakh } from "./kz-fix";

const BASE_URLS: Record<string, string> = {
  gemini: "https://generativelanguage.googleapis.com/v1beta/openai",
  groq: "https://api.groq.com/openai/v1",
};

// Values pasted into a hosting dashboard often carry a trailing newline or spaces.
const env = (name: string) => process.env[name]?.trim() || undefined;
const DEFAULT_MODEL: Record<string, string> = { gemini: "gemini-flash-lite-latest", groq: "llama-3.3-70b-versatile" };

export const isMock = () => env("AI_MOCK") === "true" || !env("AI_API_KEY");

export class AiError extends Error {
  constructor(public userMessage: string, detail?: string) {
    super(detail ?? userMessage);
  }
}

export type Usage = { input_tokens: number; output_tokens: number };

// The free Flash-Lite model now and then drops a fragment of another script into Kazakh text
// («көз алдыどのように», «сүзгىسىнен»). Kazakh here is Cyrillic, so those letters are always noise.
// A real БЖБ run also gave «Негізגי» (Hebrew). A NUL, raw or escaped in JSON, is refused by Postgres.
const FOREIGN = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{Script=Arabic}\p{Script=Hebrew}\p{Script=Thai}\p{Script=Devanagari}]+|\u0000|\\u0000/gu;
export const cleanText = (t: string) => fixKazakh(t.replace(FOREIGN, ""));
type Part = { type: "text"; text: string } | { type: "image_url"; image_url: { url: string } };
type Msg = { role: "system" | "user" | "assistant"; content: string | Part[] };
/** A user turn with a picture (a notebook page, a textbook page): text plus a data: URL. Needs a model that sees images (Gemini). */
export type WithImage = { text: string; image: string };

type Conf = { provider: string; baseUrl: string; model: string; key: string; extra: object };

function conf(provider: string, key: string, model: string | undefined, baseUrl: string | undefined): Conf {
  const url = (baseUrl ?? BASE_URLS[provider])?.replace(/\/+$/, "");
  const m = model ?? DEFAULT_MODEL[provider];
  if (!url || !m) throw new AiError("ЖИ бапталмаған. Әкімшіге хабарлаңыз.", `unknown AI provider "${provider}" without a base URL/model`);
  // Gemini's flash models think before answering; at the default depth long Kazakh answers ran past
  // the 60 s timeout. "low" is accepted by both 2.5 and 3 models; other providers reject the field.
  const extra = provider === "gemini" ? { reasoning_effort: "low" } : {};
  return { provider, baseUrl: url, model: m, key, extra };
}

/**
 * Model routing: AI_MODEL_LIGHT (if set) answers the chat, the most frequent and shortest requests;
 * AI_MODEL does the rest. A second provider (AI_FALLBACK_PROVIDER + AI_FALLBACK_API_KEY, optionally
 * AI_FALLBACK_MODEL / AI_FALLBACK_BASE_URL) is tried once when the first one fails or is out of quota.
 */
function configs(light: boolean): Conf[] {
  const provider = (env("AI_PROVIDER") ?? "gemini").toLowerCase();
  const list = [conf(provider, env("AI_API_KEY")!, (light && env("AI_MODEL_LIGHT")) || env("AI_MODEL"), env("AI_BASE_URL"))];
  const fb = env("AI_FALLBACK_PROVIDER")?.toLowerCase();
  const fbKey = env("AI_FALLBACK_API_KEY");
  if (fb && fbKey) list.push(conf(fb, fbKey, env("AI_FALLBACK_MODEL"), env("AI_FALLBACK_BASE_URL")));
  return list;
}

// Daily health per model for the teacher's «ЖИ сапасы» page. Only inside the Next server: the eval
// script runs without a database. Never blocks or breaks the AI answer.
function record(model: string, ok: boolean, fallback: boolean, ms: number, error?: string) {
  if (!process.env.NEXT_RUNTIME) return;
  import("../db")
    .then(({ sql }) => sql`insert into ai_health (model, ok, failed, fallback, ms, last_error)
      values (${model}, ${ok ? 1 : 0}, ${ok ? 0 : 1}, ${fallback ? 1 : 0}, ${ok ? ms : 0}, ${error?.slice(0, 300) ?? null})
      on conflict (day, model) do update set ok = ai_health.ok + excluded.ok, failed = ai_health.failed + excluded.failed,
        fallback = ai_health.fallback + excluded.fallback, ms = ai_health.ms + excluded.ms, last_error = coalesce(excluded.last_error, ai_health.last_error)`)
    .catch(() => {});
}

async function call(body: object, light = false) {
  const list = configs(light);
  for (let i = 0; ; i++) {
    const t0 = Date.now();
    try {
      const res = await callOne(list[i], body);
      record(list[i].model, true, i > 0, Date.now() - t0);
      return res;
    } catch (e) {
      record(list[i].model, false, i > 0, 0, e instanceof AiError ? e.message : String(e));
      if (i === list.length - 1) throw e;
    }
  }
}

async function callOne({ baseUrl, model, key, extra }: Conf, body: object) {
  let res: Response;
  // A busy model answers 503 at once; one short retry usually gets through (each try counts toward the free daily quota).
  for (let attempt = 0; ; attempt++) {
    try {
      res = await fetch(`${baseUrl}/chat/completions`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
        body: JSON.stringify({ model, ...extra, ...body }),
        signal: AbortSignal.timeout(60_000),
      });
    } catch (e) {
      throw new AiError("ЖИ-ге қосылу мүмкін болмады. Интернетті тексеріп, қайта көріңіз.", String(e));
    }
    if (res.status !== 503 || attempt === 1) break;
    await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
  }
  if (res.status === 429) {
    const text = await res.text();
    // The free tier also has a per-day cap; "a minute" would be a false promise then.
    const daily = /per day|PerDay/i.test(text);
    throw new AiError(daily ? "ЖИ-дің бүгінгі тегін сұрау шегі бітті. Ертең қайта көріңіз немесе мұғалімге хабарлаңыз." : "ЖИ қазір бос емес (сұрау шегі). Бір минуттан кейін қайта көріңіз.", text);
  }
  if (res.status === 401 || res.status === 403) throw new AiError("ЖИ кілті жарамсыз. Әкімші кілтті тексеруі керек.", `${res.status} ${await res.text()}`);
  if (!res.ok) throw new AiError("ЖИ жауап бермеді. Сәлден кейін қайта көріңіз.", `${res.status} ${await res.text()}`);
  return res;
}

/** Asks for JSON and validates it with zod; one retry with the validation error if it does not fit. */
export async function generateJson<T>(system: string, user: string | WithImage, schema: z.ZodType<T>): Promise<{ data: T; usage: Usage }> {
  const messages: Msg[] = [
    { role: "system", content: `${system}\n\n${KZ_STYLE}` },
    { role: "user", content: typeof user === "string" ? user : [{ type: "text", text: user.text }, { type: "image_url", image_url: { url: user.image } }] },
  ];
  const usage: Usage = { input_tokens: 0, output_tokens: 0 };
  for (let attempt = 0; attempt < 2; attempt++) {
    const res = await call({ messages, response_format: { type: "json_object" }, temperature: 0.3 });
    // The body can still fail after the headers came: the time limit runs out mid-answer or the socket drops.
    let json;
    try {
      json = await res.json();
    } catch (e) {
      throw new AiError("ЖИ жауабы толық келмеді (уақыт бітті не байланыс үзілді). Тапсырма санын азайтып, қайта көріңіз.", String(e));
    }
    usage.input_tokens += json.usage?.prompt_tokens ?? 0;
    usage.output_tokens += json.usage?.completion_tokens ?? 0;
    const choice = json.choices?.[0];
    if (choice?.finish_reason === "length") throw new AiError("ЖИ жауабы тым ұзын болып кесіліп қалды. Тапсырма санын азайтып көріңіз.");
    if (choice?.finish_reason === "content_filter") throw new AiError("ЖИ бұл сұрауға жауап беруден бас тартты. Материалды тексеріңіз.");
    const text: string = cleanText(choice?.message?.content ?? "");
    let parsed: unknown;
    try {
      parsed = JSON.parse(text.replace(/^```(?:json)?\s*|\s*```$/g, ""));
    } catch {
      parsed = undefined;
    }
    const result = schema.safeParse(parsed);
    if (result.success) return { data: result.data, usage };
    messages.push({ role: "assistant", content: text });
    messages.push({ role: "user", content: `Жауап схемаға сай емес: ${result.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")}. Тек түзетілген JSON қайтар.` });
  }
  throw new AiError("ЖИ дұрыс пішімде жауап бермеді. Қайта көріңіз.");
}

/** Streams chat text chunks. onDone receives token usage when the provider reports it. */
export async function streamChat(system: string, history: Msg[], onDone: (u: Usage) => void): Promise<ReadableStream<Uint8Array>> {
  const res = await call({
    messages: [{ role: "system", content: `${system}\n\n${KZ_STYLE}` }, ...history],
    stream: true,
    stream_options: { include_usage: true },
    // Lower is steadier Kazakh: at 0.5 the answers drifted into calques and broken endings.
    temperature: 0.3,
  }, true);
  const reader = res.body!.getReader();
  const dec = new TextDecoder();
  const enc = new TextEncoder();
  let buf = "";
  let carry = "";
  const usage: Usage = { input_tokens: 0, output_tokens: 0 };
  return new ReadableStream({
    // Keep reading until something is enqueued: a pull that returns empty-handed is never
    // called again, so a chunk with only a role or usage line used to stall the chat forever.
    async pull(ctrl) {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) {
          if (carry) ctrl.enqueue(enc.encode(carry));
          onDone(usage);
          ctrl.close();
          return;
        }
        buf += dec.decode(value, { stream: true });
        const lines = buf.split("\n");
        buf = lines.pop() ?? "";
        let sent = false;
        for (const line of lines) {
          if (!line.startsWith("data:")) continue;
          const data = line.slice(5).trim();
          if (data === "[DONE]") continue;
          try {
            const j = JSON.parse(data);
            if (j.usage) {
              usage.input_tokens = j.usage.prompt_tokens ?? 0;
              usage.output_tokens = j.usage.completion_tokens ?? 0;
            }
            // Fixes work on whole words and two-word phrases, so the last two words wait for the next chunk.
            carry = cleanText(carry + (j.choices?.[0]?.delta?.content ?? ""));
            const cut = carry.search(/\s\S*\s+\S*$/);
            if (cut > 0) {
              const delta = carry.slice(0, cut + 1);
              carry = carry.slice(cut + 1);
              if (delta) {
                ctrl.enqueue(enc.encode(delta));
                sent = true;
              }
            }
          } catch {
            /* partial or keep-alive line */
          }
        }
        if (sent) return;
      }
    },
    cancel() {
      reader.cancel();
    },
  });
}

/** Streams a fixed text word by word, so demo mode looks like the real thing. */
export function streamText(text: string): ReadableStream<Uint8Array> {
  const enc = new TextEncoder();
  const parts = text.split(/(?<= )/);
  let i = 0;
  return new ReadableStream({
    async pull(ctrl) {
      if (i >= parts.length) return ctrl.close();
      await new Promise((r) => setTimeout(r, 35));
      ctrl.enqueue(enc.encode(parts[i++]));
    },
  });
}
