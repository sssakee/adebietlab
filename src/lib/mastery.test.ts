import { describe, expect, it } from "vitest";
import { masteryPaths, type Progress } from "./mastery";

const none: Progress = { olen: false, olenRight: false, memorized: false, map: false, mapFull: false, letter: false, zheli: false, zheliFull: false, ending: false };
const slugs = { poem: "p", map: "m", zheli: "z" };

describe("masteryPaths", () => {
  it("opens only the first step at the start", () => {
    for (const p of masteryPaths(none, slugs)) expect(p.steps.map((s) => s.open)).toEqual([true, false, false]);
  });
  it("opens the next step once the one before is done", () => {
    const [olen] = masteryPaths({ ...none, olen: true, olenRight: true }, slugs);
    expect(olen.steps.map((s) => [s.done, s.open])).toEqual([[true, true], [true, true], [false, true]]);
  });
  it("keeps a later step closed when an earlier one is undone", () => {
    const [, map] = masteryPaths({ ...none, mapFull: true }, slugs);
    expect(map.steps.map((s) => s.open)).toEqual([true, false, true]);
  });
});
