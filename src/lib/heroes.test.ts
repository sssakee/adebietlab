import { describe, expect, it } from "vitest";
import { HEROES, heroOptions, hideName } from "./heroes";

describe("hero cards", () => {
  it("gives four different names with the right one, the same each time", () => {
    for (const h of HEROES) {
      const o = heroOptions(h.id);
      expect(o).toHaveLength(4);
      expect(new Set(o).size).toBe(4);
      expect(o).toContain(h.name);
      expect(heroOptions(h.id)).toEqual(o);
    }
  });
  it("hides the name in the description", () => {
    const h = HEROES.find((x) => x.name === "Ер Төстік")!;
    expect(hideName(h)).not.toMatch(/Төстік/);
    expect(hideName({ id: "x", slug: "x", name: "Алдар Көсе", who: "Алдар Көсенің досы" })).toBe("… … досы");
  });
});
