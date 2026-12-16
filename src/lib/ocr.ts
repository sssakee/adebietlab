import "server-only";
import { AiError, generateJson, isMock, type Usage } from "./ai";
import { OCR_SYSTEM } from "./ai/prompts/studio";
import { PageTextSchema } from "./ai/schemas";
import { mockPageText } from "./ai/mock";

export const OCR_TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/heic": "heic", "application/pdf": "pdf" };

/** Text from a photo (a notebook, a textbook page) or a PDF, read by a model that sees images. */
export async function readFile(file: File, what: "notebook" | "page"): Promise<{ text: string; usage?: Usage }> {
  if (!OCR_TYPES[file.type]) throw new AiError("Сурет (JPG, PNG, WEBP) не PDF файлын таңдаңыз.");
  if (file.size > 4 * 1024 * 1024) throw new AiError("Файл 4 МБ-тан аспауы керек. Суретті кішірейтіп көріңіз.");
  if (isMock()) return { text: mockPageText(what).text };
  const image = `data:${file.type};base64,${Buffer.from(await file.arrayBuffer()).toString("base64")}`;
  const r = await generateJson(OCR_SYSTEM(what), { text: "Мәтінді көшір.", image }, PageTextSchema);
  return { text: r.data.text.trim(), usage: r.usage };
}
