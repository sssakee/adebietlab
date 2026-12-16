import { describe, expect, it } from "vitest";
import { cleanLook, DEFAULT_LOOK, nextUnlock, unlocked } from "./avatar";

describe("avatar", () => {
  it("opens items by points", () => {
    expect(unlocked("head", "saukele", 119)).toBe(false);
    expect(unlocked("head", "saukele", 120)).toBe(true);
    expect(unlocked("head", "crown", 9999)).toBe(false);
  });
  it("replaces locked and unknown items with the default", () => {
    expect(cleanLook({ head: "saukele", body: "shapan", hand: "dombyra", extra: "x", color: "red" }, 100)).toEqual({ ...DEFAULT_LOOK, body: "shapan", color: "red" });
    expect(cleanLook(null, 0)).toEqual(DEFAULT_LOOK);
    expect(cleanLook({ color: "#fff" }, 0).color).toBe("primary");
  });
  it("names the next item to earn", () => {
    expect(nextUnlock(0)).toEqual({ name: "Кітап", need: 20 });
    expect(nextUnlock(1000)).toBeNull();
  });
});
