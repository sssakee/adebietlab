import { inflateRawSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import type { Task } from "./ai/schemas";
import { buildSheet, lessonPlanSheet, sheetDocx, sheetHtml, zip } from "./sheet-export";
import { mockLessonPlan } from "./ai/mock";

const set = { title: "«Қыс» БЖБ", kind: "bzhb" as const, grade: 5, level: "B", objective: "Теңеуді табу", material_text: "Ақ киімді, денелі.\n\nЕкінші абзац", work_title: null, inclusive: false };
const tasks: Task[] = [
  { type: "single_choice", prompt: "Кім жазды?", options: ["Абай", "Мағжан"], answer_key: 0, criteria: "Бағалау критерийі: Авторды біледі. Ойлау дағдысының деңгейі: Білу. Дескриптор: авторды атайды – 1 балл", points: 1, source_ref: "" },
  { type: "open", prompt: "Эссе жаз <қыс> туралы", options: [], answer_key: null, criteria: "Ой анық – 2 балл; дәлел бар – 2 балл", points: 4, source_ref: "" },
];
const text = (bs: ReturnType<typeof buildSheet>) => JSON.stringify(bs);

describe("sheets", () => {
  it("student sheet has no answers, teacher sheet has them with descriptors", () => {
    const s = text(buildSheet(set, tasks, false));
    expect(s).not.toMatch(/Дұрыс жауап|Дескриптор/);
    expect(s).toMatch(/Аты-жөні/);
    expect(s).toMatch(/Екінші абзац/); // the teacher's own text goes on the paper
    const t = text(buildSheet(set, tasks, true));
    expect(t).toMatch(/Дұрыс жауап.*А\) Абай/);
    expect(t).toMatch(/дәлел бар/);
    expect(t).toMatch(/"Барлығы","","5"/);
  });
  it("names a library work instead of copying it", () => {
    expect(text(buildSheet({ ...set, work_title: "Абай, «Қыс»" }, tasks, false))).not.toMatch(/Ақ киімді/);
  });
  it("escapes the print page", () => {
    expect(sheetHtml("x", buildSheet(set, tasks, false))).toContain("&lt;қыс&gt;");
  });
  it("writes a zip whose document holds the tasks", () => {
    const buf = sheetDocx(buildSheet(set, tasks, true));
    expect(buf.subarray(0, 2).toString()).toBe("PK");
    // Walk local headers to word/document.xml.
    let at = 0, doc = "";
    while (buf.readUInt32LE(at) === 0x04034b50) {
      const size = buf.readUInt32LE(at + 18), nlen = buf.readUInt16LE(at + 26);
      const name = buf.subarray(at + 30, at + 30 + nlen).toString();
      const data = buf.subarray(at + 30 + nlen, at + 30 + nlen + size);
      if (name === "word/document.xml") doc = inflateRawSync(data).toString();
      at += 30 + nlen + size;
    }
    expect(doc).toContain("Кім жазды?");
    expect(doc).toContain("&lt;қыс&gt;");
  });
  it("zip of nothing is a valid empty archive", () => {
    expect(zip([]).length).toBe(22);
  });
});

describe("lesson plan and many sets", () => {
  const plan = mockLessonPlan({ title: "Абай, «Қыс»", objective: "Кейіптеуді табу", tasks: 3 });
  it("a ҚМЖ has the school header rows and the stages table", () => {
    const html = sheetHtml("ҚМЖ", lessonPlanSheet(plan, 7));
    expect(html).toContain("Қысқа мерзімді жоспар");
    expect(html).toContain("Педагогтің аты-жөні");
    expect(html).toContain("Сабақтың барысы (45 минут)");
    expect(html).toContain("1, 2, 3-тапсырмаларды");
  });
  it("a page break becomes a Word page break", () => {
    const doc = sheetDocx([{ t: "title", text: "А" }, { t: "break" }, { t: "title", text: "Б" }]);
    expect(doc.length).toBeGreaterThan(100);
    expect(sheetHtml("x", [{ t: "break" }])).toContain('class="brk"');
  });
});
