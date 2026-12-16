import { describe, expect, it } from "vitest";
import { dealClans, parseNames } from "./clans";

describe("clans", () => {
  it("deals teams that differ by at most one", () => {
    const m = dealClans(Array.from({ length: 10 }, (_, i) => `s${i}`), () => 0.5);
    const sizes = [0, 1, 2, 3].map((c) => [...m.values()].filter((v) => v === c).length);
    expect(sizes.reduce((a, b) => a + b)).toBe(10);
    expect(Math.max(...sizes) - Math.min(...sizes)).toBeLessThanOrEqual(1);
  });
  it("reads names pasted from Excel", () => {
    expect(parseNames("1. Айару Сапарова\t7А\n2) Дана\n\nдана\n  Мирас   Ахмет \nA")).toEqual(["Айару Сапарова", "Дана", "Мирас Ахмет"]);
  });
});
