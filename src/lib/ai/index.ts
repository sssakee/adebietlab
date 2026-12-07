// The only place that talks to an AI provider. Server-only.
// Every supported provider speaks the OpenAI-compatible chat API, so one fetch covers them:
//   AI_PROVIDER=gemini  → Google Gemini (free tier, key from aistudio.google.com)
//   AI_PROVIDER=groq    → Groq (free tier, key from console.groq.com)
//   AI_PROVIDER=openai  → any OpenAI-compatible endpoint, set AI_BASE_URL
// AI_MOCK=true skips all of this and returns rule-based demo answers.
import "server-only";
import type { z } from "zod";
import { log, record } from "@/lib/telemetry";

const BASE_URLS: Record<string, string> = {
  gemini: "https://generativelanguage.googleapis.com/v1beta/openai",
  groq: "https://api.groq.com/openai/v1",
};

// Values pasted into a hosting dashboard often carry a trailing newline or spaces.
const env = (name: string) => process.env[name]?.trim() || undefined;
const DEFAULT_MODEL: Record<string, string> = { gemini: "gemini-flash-lite-latest", groq: "llama-3.3-70b-versatile" };

export const isMock = () => env("AI_MOCK") === "true" || !env("AI_API_KEY");

export class AiError extends Error {
  /** kind: what went wrong with the provider (network_error, rate_limited, auth_error, http_error) or "error". */
  constructor(public userMessage: string, detail?: string, public kind = "error") {
    super(detail ?? userMessage);
  }
}

export type Usage = { input_tokens: number; output_tokens: number };

// The free Flash-Lite model now and then drops a fragment of another script into Kazakh text
// («көз алдыどのように», «сүзгىسىнен»). Kazakh here is Cyrillic, so those letters are always noise.
const FOREIGN = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{Script=Arabic}\p{Script=Thai}\p{Script=Devanagari}]+/gu;
export const cleanText = (t: string) => t.replace(FOREIGN, "");
type Msg = { role: "system" | "user" | "assistant"; content: string };

function config() {
  const provider = (env("AI_PROVIDER") ?? "gemini").toLowerCase();
  const baseUrl = (env("AI_BASE_URL") ?? BASE_URLS[provider])?.replace(/\/+$/, "");
  const model = env("AI_MODEL") ?? DEFAULT_MODEL[provider];
  if (!baseUrl || !model) throw new AiError("ЖИ бапталмаған. Әкімшіге хабарлаңыз.", `unknown AI_PROVIDER "${provider}" without AI_BASE_URL/AI_MODEL`);
  // Gemini's flash models think before answering; at the default depth long Kazakh answers ran past
  // the 60 s timeout. "low" is accepted by both 2.5 and 3 models; other providers reject the field.
  const extra = provider === "gemini" ? { reasoning_effort: "low" } : {};
  return { baseUrl, model, key: env("AI_API_KEY")!, extra };
}

/** One provider call, measured: duration and outcome per model, and an error log when it fails. */
async function call(body: object) {
  const { model } = config();
  const started = performance.now();
  let outcome = "ok";
  try {
    return await send(body);
  } catch (e) {
    outcome = e instanceof AiError ? e.kind : "error";
    log("error", `AI provider call failed (${outcome})`, { model, detail: (e instanceof Error ? e.message : String(e)).slice(0, 300) });
    throw e;
  } finally {
    const attrs = { model, outcome };
    record("aiProviderCalls", attrs);
    record("aiProviderDuration", attrs, (performance.now() - started) / 1000);
  }
}

async function send(body: object) {
  const { baseUrl, model, key, extra } = config();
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
      throw new AiError("ЖИ-ге қосылу мүмкін болмады. Интернетті тексеріп, қайта көріңіз.", String(e), "network_error");
    }
    if (res.status !== 503 || attempt === 1) break;
    await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
  }
  if (res.status === 429) {
    const text = await res.text();
    // The free tier also has a per-day cap; "a minute" would be a false promise then.
    const daily = /per day|PerDay/i.test(text);
    throw new AiError(daily ? "ЖИ-дің бүгінгі тегін сұрау шегі бітті. Ертең қайта көріңіз немесе мұғалімге хабарлаңыз." : "ЖИ қазір бос емес (сұрау шегі). Бір минуттан кейін қайта көріңіз.", text, "rate_limited");
  }
  if (res.status === 401 || res.status === 403) throw new AiError("ЖИ кілті жарамсыз. Әкімші кілтті тексеруі керек.", `${res.status} ${await res.text()}`, "auth_error");
  if (!res.ok) throw new AiError("ЖИ жауап бермеді. Сәлден кейін қайта көріңіз.", `${res.status} ${await res.text()}`, "http_error");
  return res;
}

/** Asks for JSON and validates it with zod; one retry with the validation error if it does not fit. */
export async function generateJson<T>(system: string, user: string, schema: z.ZodType<T>): Promise<{ data: T; usage: Usage }> {
  const messages: Msg[] = [
    { role: "system", content: system },
    { role: "user", content: user },
  ];
  const usage: Usage = { input_tokens: 0, output_tokens: 0 };
  for (let attempt = 0; attempt < 2; attempt++) {
    const res = await call({ messages, response_format: { type: "json_object" }, temperature: 0.4 });
    const json = await res.json();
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
    messages: [{ role: "system", content: system }, ...history],
    stream: true,
    stream_options: { include_usage: true },
    temperature: 0.5,
  });
  const reader = res.body!.getReader();
  const dec = new TextDecoder();
  const enc = new TextEncoder();
  let buf = "";
  const usage: Usage = { input_tokens: 0, output_tokens: 0 };
  return new ReadableStream({
    // Keep reading until something is enqueued: a pull that returns empty-handed is never
    // called again, so a chunk with only a role or usage line used to stall the chat forever.
    async pull(ctrl) {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) {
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
            const delta = cleanText(j.choices?.[0]?.delta?.content ?? "");
            if (delta) {
              ctrl.enqueue(enc.encode(delta));
              sent = true;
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
