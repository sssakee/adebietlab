// Frontend unit tests: components rendered to HTML, no browser needed.
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { Bars } from "./Bars";
import { Ring } from "./Ring";

describe("Ring", () => {
  it("states progress for screen readers and shows value / max", () => {
    const html = renderToStaticMarkup(<Ring value={3} max={5} label="тапсырма" />);
    expect(html).toContain('aria-label="Орындалды: 3 / 5"');
    expect(html).toContain("/5");
    expect(html).toContain("тапсырма");
  });
});

describe("Bars", () => {
  it("shows the empty message when there is no data", () => {
    expect(renderToStaticMarkup(<Bars bars={[]} empty="Әзірге дерек жоқ" />)).toContain("Әзірге дерек жоқ");
  });

  it("writes every percentage and marks weak ones red", () => {
    const html = renderToStaticMarkup(
      <Bars bars={[{ label: "Ұйқас", pct: 40, n: 12 }, { label: "Буын", pct: 90, n: 12 }]} empty="" />,
    );
    expect(html).toContain("40%");
    expect(html).toContain("90%");
    expect(html.match(/bg-red(?=[\s"])/g)).toHaveLength(1);
    expect(html).toContain("12 оқушы");
  });

  it("keeps a visible sliver for 0%", () => {
    expect(renderToStaticMarkup(<Bars bars={[{ label: "Сюжет", pct: 0, n: 3 }]} empty="" />)).toContain("width:2%");
  });
});
