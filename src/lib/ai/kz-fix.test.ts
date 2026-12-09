import { describe, expect, it } from "vitest";
import { fixKazakh } from "./kz-fix";

describe("fixKazakh", () => {
  it("калька мен қате бұйрық райды түзетеді", () => {
    expect(fixKazakh("Алдымен айтышы, сен қалай жұмыс жасадың?")).toBe("Алдымен айтшы, сен қалай жұмыс істедің?");
    expect(fixKazakh("Оқушылар жұмыс жасаған сайын")).toBe("Оқушылар жұмыс істеген сайын");
    expect(fixKazakh("Ол жұмыс жасайды.")).toBe("Ол жұмыс істейді.");
    expect(fixKazakh("Бұл оқиға ауылда орын алды.")).toBe("Бұл оқиға ауылда болды.");
    expect(fixKazakh("Айтышы!")).toBe("Айтшы!");
  });
  it("кириллица сөздің ішіндегі латын әрпін ауыстырады, ағылшын сөзге тимейді", () => {
    expect(fixKazakh("кейiпкер")).toBe("кейіпкер");
    expect(fixKazakh("aқын")).toBe("ақын");
    expect(fixKazakh("PIN код, ӘдебиетLab")).toBe("PIN код, ӘдебиетLab");
  });
  it("дұрыс мәтінді өзгертпейді", () => {
    const t = "Кейіпкердің ісіне қарашы: ол неге олай істеді?";
    expect(fixKazakh(t)).toBe(t);
  });
});
