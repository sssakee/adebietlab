import { describe, expect, it } from "vitest";
import { classIndicators, mark, earlyWarning } from "./term";

describe("тоқсандық есеп", () => {
  it("converts percentages at the criteria boundaries", () => {
    expect([100, 85, 84, 65, 64, 40, 39, 0].map(mark)).toEqual([5, 5, 4, 4, 3, 3, 2, 2]);
  });
  it("counts үлгерім and сапа", () => {
    const r = classIndicators([90, 70, 50, 30]);
    expect(r.counts).toEqual({ 5: 1, 4: 1, 3: 1, 2: 1 });
    expect(r.progress).toBe(75);
    expect(r.quality).toBe(50);
    expect(classIndicators([]).progress).toBe(0);
  });
});

describe("earlyWarning", () => {
  it("flags a drop of 15 points and two idle weeks, worst first", () => {
    const out = earlyWarning([
      { id: "a", name: "А", recent: 50, before: 80, idle: 1 },
      { id: "b", name: "Б", recent: 70, before: 80, idle: 2 },
      { id: "c", name: "В", recent: null, before: null, idle: 20 },
      { id: "d", name: "Г", recent: null, before: null, idle: null },
    ]);
    expect(out.map((x) => x.id)).toEqual(["d", "a", "c"]);
    expect(out[1].why).toBe("нәтижесі 80% → 50%");
  });
});
