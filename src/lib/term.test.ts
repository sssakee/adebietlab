import { describe, expect, it } from "vitest";
import { classIndicators, mark } from "./term";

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
