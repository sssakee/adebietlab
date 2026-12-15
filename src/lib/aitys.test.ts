import { describe, expect, it } from "vitest";
import { scoreStanza } from "./aitys";
import { rhymes } from "./poem";

describe("айтыс", () => {
  it("rhymes by the last two letters", () => {
    expect(rhymes("бала келді", "жер берді")).toBe(true);
    expect(rhymes("бала", "дала")).toBe(true);
    expect(rhymes("бала", "жер")).toBe(false);
    expect(rhymes("", "")).toBe(false);
  });

  it("scores meter, the а-а-б-а scheme and a picked-up word", () => {
    // ал-тын-дай жар-қы-рай-ды күн = 8; the second line has 9
    const st = ["алтындай жарқырайды күн", "ақ қарға оранған жер бүгін", "таулар тұр мұзды киініп", "даланың кең тынысы түн"];
    const s = scoreStanza(st, "zhyr", ["қыстың ақ қарға көмілген"]);
    expect(s.lines.map((l) => l.syllables)).toEqual([8, 9, 8, 8]);
    expect(s.lines[1].rhyme).toBe(false);
    expect(s.lines[3].rhyme).toBe(true);
    expect(s.scheme).toBe(false);
    expect(s.reply).toBe("қарға");
    expect(s.total).toBe(6 + 1 + 1);
  });

  it("gives the scheme bonus only for а-а-б-а", () => {
    const st = ["күн", "түн", "ай", "мүн"];
    expect(scoreStanza(st, "qara").scheme).toBe(true);
    expect(scoreStanza(st, "qara").total).toBe(2 + 2);
  });
});
