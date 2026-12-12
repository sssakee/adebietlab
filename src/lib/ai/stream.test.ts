import { afterEach, expect, test, vi } from "vitest";

vi.mock("server-only", () => ({}));

afterEach(() => vi.unstubAllGlobals());

// Gemini's first chunk carries only the role; the stream must keep reading past it.
test("streamChat reads past chunks with no text", async () => {
  process.env.AI_API_KEY = "test";
  const sse = [
    'data: {"choices":[{"delta":{"role":"assistant"}}]}\n\n',
    'data: {"choices":[{"delta":{"content":"Сәлем"}}]}\n\n',
    'data: {"choices":[{"delta":{"content":", дос"}}]}\n\ndata: {"choices":[],"usage":{"prompt_tokens":3,"completion_tokens":2}}\n\n',
    "data: [DONE]\n\n",
  ];
  const enc = new TextEncoder();
  const body = new ReadableStream({ start: (c) => (sse.forEach((s) => c.enqueue(enc.encode(s))), c.close()) });
  vi.stubGlobal("fetch", vi.fn(async () => new Response(body)));
  const { streamChat } = await import("./index");
  let usage;
  const text = await new Response(await streamChat("sys", [{ role: "user", content: "q" }], (u) => (usage = u))).text();
  expect(text).toBe("Сәлем, дос");
  expect(usage).toEqual({ input_tokens: 3, output_tokens: 2 });
});

test("cleanText drops other scripts the model sometimes mixes into Kazakh", async () => {
  const { cleanText } = await import("./index");
  expect(cleanText("көз алдыどのように елестейді")).toBe("көз алды елестейді");
  expect(cleanText("Абай «Қыс» өлеңі, 1-шумақ.")).toBe("Абай «Қыс» өлеңі, 1-шумақ.");
  expect(cleanText("Негізגי бөлім")).toBe("Негіз бөлім");
  expect(JSON.parse(cleanText('{"a":"а\\u0000б\u0000"}'))).toEqual({ a: "аб" });
});

test("streamChat fixes a calque split across chunks", async () => {
  process.env.AI_API_KEY = "test";
  const sse = ["Сен қалай жұмыс", " жа", "садың? Айты", "шы!"].map((t) => `data: ${JSON.stringify({ choices: [{ delta: { content: t } }] })}\n\n`);
  const enc = new TextEncoder();
  const body = new ReadableStream({ start: (c) => (sse.forEach((s) => c.enqueue(enc.encode(s))), c.close()) });
  vi.stubGlobal("fetch", vi.fn(async () => new Response(body)));
  const { streamChat } = await import("./index");
  const text = await new Response(await streamChat("sys", [{ role: "user", content: "q" }], () => {})).text();
  expect(text).toBe("Сен қалай жұмыс істедің? Айтшы!");
});
