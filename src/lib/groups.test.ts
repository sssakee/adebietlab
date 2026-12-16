import { describe, expect, it } from "vitest";
import { groupCount, parseNames, split, THEMES } from "./groups";

const names = ["Айару", "Дана", "Мирас", "Ерлан", "Әсел", "Нұрлан", "Ботагөз"];

describe("groups", () => {
  it("reads one name per line, drops numbers and repeats", () => {
    expect(parseNames("1. Айару\n2) Дана\n- Мирас\n\nдана\n  Ерлан  Ұлы ")).toEqual(["Айару", "Дана", "Мирас", "Ерлан Ұлы"]);
  });
  it("splits into groups whose sizes differ by at most one, everyone once", () => {
    for (const m of ["random", "count", "abc"] as const) {
      const g = split(names, 3, m);
      expect(g.map((x) => x.length).sort()).toEqual([2, 2, 3]);
      expect(g.flat().sort()).toEqual([...names].sort());
    }
  });
  it("counts off 1, 2, 3 in list order", () => {
    expect(split(names, 3, "count")[0]).toEqual(["Айару", "Ерлан", "Ботагөз"]);
  });
  it("group count by size never exceeds 8 or the number of students", () => {
    expect(groupCount(25, "size", 4)).toBe(6);
    expect(groupCount(30, "size", 2)).toBe(8);
    expect(groupCount(3, "groups", 5)).toBe(3);
    expect(groupCount(0, "groups", 4)).toBe(0);
  });
  it("every theme names eight groups", () => {
    for (const t of THEMES) expect(t.groups).toHaveLength(8);
  });
});
