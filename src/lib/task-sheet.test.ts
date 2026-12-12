import { describe, expect, it } from "vitest";
import { answerText, parseCriteria } from "./task-sheet";

describe("answerText", () => {
  it("names the option by letter", () => {
    expect(answerText({ type: "single_choice", options: ["Абай", "Мағжан"], answer_key: 1 })).toBe("Б) Мағжан");
    expect(answerText({ type: "multiple_choice", options: ["а", "ә", "б"], answer_key: [0, 2] })).toBe("А) а; В) б");
  });
  it("puts ordering in the right order (key[i] is the place of option i)", () => {
    expect(answerText({ type: "ordering", options: ["үш", "бір", "екі"], answer_key: [2, 0, 1] })).toBe("1) бір  2) екі  3) үш");
  });
  it("writes pairs, blanks and open tasks in words", () => {
    expect(answerText({ type: "matching", options: [], answer_key: { Қозы: "Баян" } })).toBe("Қозы — Баян");
    expect(answerText({ type: "fill_blank", options: [], answer_key: ["сақалды", "сақал"] })).toBe("сақалды / сақал");
    expect(answerText({ type: "open", options: [], answer_key: null })).toMatch(/дескриптор/);
  });
});

describe("parseCriteria", () => {
  it("splits the БЖБ format into criterion, level and scored descriptors", () => {
    const r = parseCriteria("Бағалау критерийі: Кейіпкерді сипаттайды. Ойлау дағдысының деңгейі: Қолдану. Дескриптор: кейіпкерді атайды – 1 балл; мәтіннен дәлел келтіреді – 2 балл", 3);
    expect(r.criterion).toBe("Кейіпкерді сипаттайды");
    expect(r.level).toBe("Қолдану");
    expect(r.descriptors).toEqual([{ text: "кейіпкерді атайды", points: 1 }, { text: "мәтіннен дәлел келтіреді", points: 2 }]);
  });
  it("reads '(2)' scores in a comma list", () => {
    expect(parseCriteria("Тәсіл аталды (2), мәтіннен мысал келтірілді (2).", 4).descriptors).toEqual([{ text: "Тәсіл аталды", points: 2 }, { text: "мәтіннен мысал келтірілді", points: 2 }]);
  });
  it("gives free text all the points", () => {
    expect(parseCriteria("Дұрыс нұсқа таңдалса — толық балл.", 1).descriptors).toEqual([{ text: "Дұрыс нұсқа таңдалса — толық балл", points: 1 }]);
  });
});

describe("demo БЖБ and inclusive version", async () => {
  const { mockAdapt, mockGenerate } = await import("./ai/mock");
  const { TaskSchema } = await import("./ai/schemas");
  const material = "Ақ киімді, денелі, ақ сақалды қария келді. Соқыр, мылқау, танымас тірі жанды. Үсті-басы ақ қырау, түсі суық. Басқан жері сықырлап, келіп қалды. Қыс келгенде дала аппақ болды. Балалар шана тебуге шықты.";
  const base = mockGenerate({ methodSlug: "bloom", material, count: 6, level: "B" });
  it("every БЖБ task has descriptors that add up to its points, and ends with an essay", () => {
    const g = mockAdapt(base, { kind: "bzhb", inclusive: false, final: "essay", material });
    for (const t of g.tasks) {
      expect(TaskSchema.safeParse(t).success).toBe(true);
      const r = parseCriteria(t.criteria, t.points);
      expect(r.level).not.toBe("");
      expect(r.descriptors.reduce((s, d) => s + d.points, 0)).toBe(t.points);
    }
    expect(g.tasks.at(-1)!.prompt).toMatch(/^Эссе/);
    expect(mockAdapt(base, { kind: "bzhb", inclusive: false, final: "analysis", material }).tasks.at(-1)!.prompt).toMatch(/^Талдау/);
  });
  it("the inclusive version has at most three options and sentence starters", () => {
    const g = mockAdapt(base, { kind: "bzhb", inclusive: true, final: "auto", material });
    for (const t of g.tasks) {
      expect(TaskSchema.safeParse(t).success).toBe(true);
      if (t.type === "single_choice") expect(t.options.length).toBeLessThanOrEqual(3);
      const r = parseCriteria(t.criteria, t.points);
      expect(r.descriptors.reduce((s, d) => s + d.points, 0)).toBe(t.points);
    }
    expect(g.tasks.find((t) => t.type === "open")!.prompt).toMatch(/Сөйлем басы/);
  });
});
