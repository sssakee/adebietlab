import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Brand rule: every text colour on every background it sits on is ≥ 4.5:1 (WCAG AA), in both themes.
const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");

function block(start: string) {
  const from = css.indexOf(start);
  return css.slice(from, css.indexOf("}", from));
}
function tokens(text: string) {
  return Object.fromEntries([...text.matchAll(/--color-([\w-]+):\s*(#[0-9a-f]{6})/gi)].map((m) => [m[1], m[2]]));
}
const light = tokens(block("@theme"));
const dark = { ...light, ...tokens(block(':root[data-theme="dark"]')) };

function lum(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function ratio(a: string, b: string) {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

const PAIRS: [text: string, bg: string][] = [
  ...["bg", "surface", "soft", "accent-soft", "kiiz"].flatMap((bg) => [["ink", bg], ["muted", bg]] as [string, string][]),
  ["primary", "surface"],
  ["primary", "bg"],
  ["primary-dark", "accent-soft"],
  ["on-color", "primary"],
  ["on-color", "green-ink"],
  ["on-color", "red-ink"],
  ["on-gold", "gold"],
  ["red-ink", "red-soft"],
  ["green-ink", "green-soft"],
  ["zhusan-ink", "zhusan-soft"],
  ["zhusan-ink", "surface"],
  ["ink", "gold-soft"],
];

describe("контраст 4,5:1", () => {
  it("reads both themes from globals.css", () => {
    expect(Object.keys(light).length).toBeGreaterThan(30);
    expect(dark.bg).not.toBe(light.bg);
  });
  for (const [name, theme] of [["жарық", light], ["қараңғы", dark]] as const) {
    it.each(PAIRS)(`${name}: %s / %s`, (fg, bg) => {
      expect(theme[fg], fg).toBeDefined();
      expect(theme[bg], bg).toBeDefined();
      expect(ratio(theme[fg], theme[bg])).toBeGreaterThanOrEqual(4.5);
    });
  }
});
