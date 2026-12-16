import { describe, expect, it } from "vitest";
import { styleNotes } from "./style-check";

describe("styleNotes", () => {
  it("marks calques without changing the text", () => {
    const n = styleNotes("Абай көп жұмыс жасады. Бұл оқиға ауылда орын алды. Ол ақын болып табылады.");
    expect(n.map((x) => x.found)).toEqual(["жұмыс жасады", "орын алды", "болып табылады"]);
  });
  it("leaves clean text and lookalike words alone", () => {
    expect(styleNotes("Абай көп жұмыс істеді. Қорын алды деген сөз жоқ. Табылады.")).toEqual([]);
  });
  it("finds a doubled word once", () => {
    expect(styleNotes("Ол ол үйге келді, келді келді.").map((x) => x.found)).toEqual(["келді келді"]);
  });
});
