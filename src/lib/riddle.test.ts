import { describe, expect, it } from "vitest";
import { maskTitle, riddleFor, shareLine } from "./riddle";

const works = [
  { slug: "er-tostik", title: "Ер Төстік", author: "Халық ауыз әдебиеті", author_years: null, genre: "Ертегі", grades: [5], summary: "Ер Төстік пен оның тұлпары Шалқұйрық туралы қиял-ғажайып ертегі. Төстік жер астына түседі." },
  { slug: "abai-qys", title: "Қыс", author: "Абай Құнанбайұлы", author_years: "1845–1904", genre: "Өлең", grades: [5, 6, 7], summary: "Абай қысты ақ киімді, ақ сақалды қарт бейнесінде кейіптеп суреттейді." },
];

describe("Құпия шығарма", () => {
  it("hides the title and its endings", () => {
    expect(maskTitle(works[0].summary, works[0].title)).toBe("Ер … пен оның тұлпары Шалқұйрық туралы қиял-ғажайып ертегі.");
    expect(maskTitle(works[1].summary, works[1].title)).not.toContain("қысты");
  });
  it("is the same riddle all day, with five clues", () => {
    const a = riddleFor(works, "2026-12-16")!;
    expect(riddleFor(works, "2026-12-16")!.slug).toBe(a.slug);
    expect(a.clues).toHaveLength(5);
    expect(a.clues.join(" ")).not.toMatch(/Төстік|Қыс\b/);
  });
  it("shares squares, not the answer", () => {
    expect(shareLine("2026-12-16", 3, true)).toBe("ӘдебиетLab · Құпия шығарма 16.12\n3/5 🟥🟥🟩⬜⬜");
    expect(shareLine("2026-12-16", 5, false)).toContain("✗/5 🟥🟥🟥🟥🟥");
  });
});
