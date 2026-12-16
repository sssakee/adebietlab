import { deflateRawSync } from "node:zlib";
import { SET_KIND_LABEL, TASK_TYPE_LABEL, type LessonPlan, type SetKind, type Task } from "./ai/schemas";
import { answerText, letter, parseCriteria } from "./task-sheet";

// A БЖБ/ТЖБ paper as plain blocks, then the same blocks as a Word file or a print page.
// No library: a .docx is a zip of three XML files.

export type SheetSet = { title: string; kind: SetKind; grade: number; level: string; objective: string; material_text: string; work_title: string | null; inclusive: boolean };
type Run = { text: string; bold?: boolean };
export type Block =
  | { t: "title"; text: string }
  | { t: "p"; runs: Run[]; small?: boolean }
  | { t: "task"; text: string }
  | { t: "lines"; n: number }
  | { t: "table"; head: string[]; rows: string[][]; widths: number[] }
  | { t: "break" }
  /** «Сабақтан кейінгі парақ»: a QR code to the assignment, the student scans it and answers online. */
  | { t: "qr"; svg: string; url: string };

const p = (...runs: (Run | string)[]): Block => ({ t: "p", runs: runs.map((r) => (typeof r === "string" ? { text: r } : r)) });
const b = (text: string): Run => ({ text, bold: true });
const note = (text: string): Block => ({ t: "p", runs: [{ text }], small: true });

/** Answer lines for an open task: an essay gets a page, a short answer a few lines. */
const linesFor = (t: Task) => Math.min(14, Math.max(3, t.points * 2));

export function buildSheet(set: SheetSet, tasks: Task[], forTeacher: boolean): Block[] {
  const total = tasks.reduce((s, t) => s + t.points, 0);
  const kind = set.kind === "lesson" ? "Сабаққа арналған тапсырмалар" : SET_KIND_LABEL[set.kind].full;
  const out: Block[] = [
    { t: "title", text: set.title },
    p(b(kind), ` · ${set.grade}-сынып${set.kind === "lesson" ? ` · ${set.level} деңгей` : ""} · жалпы балл: ${total}${forTeacher ? " · МҰҒАЛІМ ПАРАҒЫ (жауаптар)" : ""}`),
  ];
  if (set.objective) out.push(p(b("Оқу мақсаты: "), set.objective));
  if (forTeacher) {
    if (set.inclusive) out.push(p(b("Инклюзивті нұсқа: "), "ерекше білім беру қажеттілігі бар оқушыға бейімделген."));
  } else {
    out.push(p("Аты-жөні: ______________________________   Сынып: ________   Күні: ____________"));
    // Teacher's own pasted text goes on the paper; a library work is named, its text is read from the book.
    if (set.work_title) out.push(p(b("Шығарма: "), set.work_title));
    else if (set.material_text) out.push(p(b("Мәтін")), ...set.material_text.split(/\n{2,}/).map((x) => note(x.trim())));
  }

  tasks.forEach((t, i) => {
    out.push({ t: "task", text: `${i + 1}. ${t.prompt} (${t.points} балл)` });
    if (t.type === "single_choice" || t.type === "multiple_choice") {
      if (t.type === "multiple_choice" && !forTeacher) out.push(note("Бірнеше дұрыс жауап болуы мүмкін."));
      t.options.forEach((o, j) => out.push(p(`${letter(j)}) ${o}`)));
    } else if (t.type === "ordering") {
      if (!forTeacher) out.push(note("Әр жолдың алдына реттік нөмірін жаз (1 — бірінші)."));
      t.options.forEach((o) => out.push(p(forTeacher ? `• ${o}` : `____  ${o}`)));
    } else if (t.type === "matching") {
      const left = Object.keys((t.answer_key ?? {}) as Record<string, string>);
      const n = Math.max(left.length, t.options.length);
      out.push({ t: "table", head: ["", "", ""], widths: [45, 10, 45], rows: Array.from({ length: n }, (_, j) => [left[j] ? `${j + 1}. ${left[j]}` : "", "", t.options[j] ? `${letter(j)}) ${t.options[j]}` : ""]) });
      if (!forTeacher) out.push(p(`Жауабы: ${left.map((_, j) => `${j + 1} — ___`).join(",  ")}`));
    } else if (t.type === "fill_blank") {
      if (!forTeacher) out.push(p("Жауабы: ______________________"));
    } else if (!forTeacher) out.push({ t: "lines", n: linesFor(t) });

    if (forTeacher) {
      if (t.type !== "open") out.push(p(b("Дұрыс жауап: "), answerText(t)));
      const r = parseCriteria(t.criteria, t.points);
      const rows = r.descriptors.map((d) => [d.text, String(d.points)]);
      if (r.criterion) out.push(p(b("Бағалау критерийі: "), r.criterion));
      if (r.level) out.push(p(b("Ойлау дағдысының деңгейі: "), r.level));
      out.push({ t: "table", head: ["Дескриптор", "Балл"], widths: [85, 15], rows });
    }
  });

  if (forTeacher) {
    out.push({ t: "task", text: "Балл кестесі" });
    out.push({
      t: "table",
      head: ["№", "Тапсырма түрі", "Ойлау деңгейі", "Балл"],
      widths: [8, 37, 40, 15],
      rows: [...tasks.map((t, i) => [String(i + 1), TASK_TYPE_LABEL[t.type], parseCriteria(t.criteria, t.points).level || "—", String(t.points)]), ["", "Барлығы", "", String(total)]],
    });
  } else out.push(p(b("Жиналған балл: "), `______ / ${total}`));
  return out;
}

// ---------- print page (the browser saves it as PDF) ----------

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const runsHtml = (rs: Run[]) => rs.map((r) => (r.bold ? `<b>${esc(r.text)}</b>` : esc(r.text))).join("");

/** A ҚМЖ as blocks: the header table the school form asks for, then the lesson stage by stage. */
export function lessonPlanSheet(plan: LessonPlan, grade: number): Block[] {
  const total = plan.stages.reduce((s, x) => s + x.minutes, 0);
  return [
    { t: "title", text: "Қысқа мерзімді жоспар" },
    {
      t: "table", head: ["Бөлім", "Мазмұны"], widths: [30, 70],
      rows: [
        ["Пән", "Қазақ әдебиеті"],
        ["Педагогтің аты-жөні", ""],
        ["Күні", ""],
        ["Сынып", `${grade}-сынып. Қатысқандар саны: ___ Қатыспағандар саны: ___`],
        ["Сабақтың тақырыбы", plan.topic],
        ["Оқу бағдарламасына сәйкес оқу мақсаттары", plan.objectives.join("\n")],
        ["Сабақтың мақсаты", `Барлық оқушы: ${plan.goals.all}\nОқушылардың басым бөлігі: ${plan.goals.most}\nКейбір оқушылар: ${plan.goals.some}`],
        ["Бағалау критерийлері", plan.criteria.map((c, i) => `${i + 1}. ${c}`).join("\n")],
        ["Тілдік мақсат", plan.language],
        ["Құндылықтарды дарыту", plan.values],
      ],
    },
    { t: "task", text: `Сабақтың барысы (${total} минут)` },
    {
      t: "table", head: ["Кезең, уақыты", "Педагогтің әрекеті", "Оқушының әрекеті", "Бағалау", "Ресурстар"], widths: [14, 32, 24, 16, 14],
      rows: plan.stages.map((x) => [`${x.stage}\n${x.minutes} мин`, x.teacher, x.students, x.assessment, x.resources]),
    },
    { t: "task", text: "Саралау" },
    p(plan.differentiation),
    { t: "task", text: "Рефлексия" },
    p(plan.reflection),
  ];
}

export function sheetHtml(title: string, blocks: Block[]): string {
  const body = blocks
    .map((x) => {
      if (x.t === "title") return `<h1>${esc(x.text)}</h1>`;
      if (x.t === "task") return `<h2>${esc(x.text)}</h2>`;
      if (x.t === "p") return `<p${x.small ? ' class="s"' : ""}>${runsHtml(x.runs)}</p>`;
      if (x.t === "lines") return `<div class="lines" style="height:${x.n * 9}mm"></div>`;
      if (x.t === "break") return `<div class="brk"></div>`;
      if (x.t === "qr") return `<div class="qr">${x.svg}<p class="s">Телефонмен сканерле де, жауабыңды сайтта жібер</p></div>`;
      const head = x.head.some(Boolean) ? `<thead><tr>${x.head.map((h, i) => `<th style="width:${x.widths[i]}%">${esc(h)}</th>`).join("")}</tr></thead>` : "";
      return `<table${x.head.some(Boolean) ? "" : ' class="plain"'}>${head}<tbody>${x.rows.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
    })
    .join("\n");
  return `<!DOCTYPE html><html lang="kk"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title>
<style>
@page{size:A4;margin:16mm 15mm}
*{box-sizing:border-box}
body{font:12pt/1.45 "Times New Roman",Times,serif;color:#000;background:#fff;max-width:180mm;margin:0 auto;padding:8mm 0}
h1{font-size:16pt;text-align:center;margin:0 0 4mm}
h2{font-size:12pt;margin:6mm 0 2mm;break-after:avoid}
p{margin:1mm 0}.s{font-size:10.5pt}
table{width:100%;border-collapse:collapse;margin:2mm 0;break-inside:avoid}
th,td{border:1px solid #000;padding:1.5mm 2mm;text-align:left;vertical-align:top;white-space:pre-line}
th{background:#eee}table.plain td{border:0;padding:1mm 2mm}
td:last-child:not(:first-child){text-align:center}table.plain td:last-child{text-align:left}
.brk{break-after:page;height:0}@media screen{.brk{border-top:2px dashed #999;margin:10mm 0}}
.qr{float:right;width:34mm;margin:0 0 3mm 4mm;text-align:center}.qr svg{width:30mm;height:30mm}.qr p{margin:0;font-size:8pt;line-height:1.2}
.lines{background:repeating-linear-gradient(transparent 0 8.6mm,#999 8.6mm 9mm);margin:2mm 0}
.bar{position:sticky;top:0;display:flex;gap:8px;justify-content:center;padding:10px;background:#f4f7ff;border-bottom:1px solid #d3e0fa;font:600 14px system-ui,sans-serif}
.bar button{font:inherit;padding:10px 18px;border-radius:999px;border:0;background:#0f5cf2;color:#fff;cursor:pointer}
@media print{.bar{display:none}body{padding:0}}
</style></head><body>
<div class="bar"><button type="button" onclick="print()">PDF ретінде сақтау / басып шығару</button></div>
${body}
<script>addEventListener("load",()=>setTimeout(()=>print(),300))</script>
</body></html>`;
}

// ---------- .docx ----------

const xml = (s: string) => s.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]!).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "");
const run = (r: Run, size = 24) => `<w:r><w:rPr>${r.bold ? "<w:b/>" : ""}<w:sz w:val="${size}"/></w:rPr><w:t xml:space="preserve">${xml(r.text)}</w:t></w:r>`;
const para = (rs: Run[], o: { size?: number; center?: boolean; before?: number; keep?: boolean } = {}) =>
  `<w:p><w:pPr>${o.keep ? "<w:keepNext/>" : ""}<w:spacing w:before="${o.before ?? 0}" w:after="60"/>${o.center ? '<w:jc w:val="center"/>' : ""}</w:pPr>${rs.map((r) => run(r, o.size)).join("")}</w:p>`;

function tableXml(x: Extract<Block, { t: "table" }>) {
  const W = 9600; // twips across an A4 text column
  const border = x.head.some(Boolean) ? "single" : "nil";
  const cell = (text: string, i: number, bold = false) =>
    `<w:tc><w:tcPr><w:tcW w:w="${Math.round((W * x.widths[i]) / 100)}" w:type="dxa"/></w:tcPr>${text.split("\n").map((line) => para([{ text: line, bold }], { size: 22 })).join("")}</w:tc>`;
  const rows = [...(x.head.some(Boolean) ? [x.head.map((h, i) => cell(h, i, true))] : []), ...x.rows.map((r) => r.map((c, i) => cell(c, i)))];
  const edges = ["top", "left", "bottom", "right", "insideH", "insideV"].map((e) => `<w:${e} w:val="${border}" w:sz="4" w:color="000000"/>`).join("");
  return `<w:tbl><w:tblPr><w:tblW w:w="${W}" w:type="dxa"/><w:tblBorders>${edges}</w:tblBorders></w:tblPr><w:tblGrid>${x.widths.map((w) => `<w:gridCol w:w="${Math.round((W * w) / 100)}"/>`).join("")}</w:tblGrid>${rows.map((r) => `<w:tr>${r.join("")}</w:tr>`).join("")}</w:tbl>${para([{ text: "" }], { size: 8 })}`;
}

function documentXml(blocks: Block[]) {
  const body = blocks
    .map((x) => {
      if (x.t === "title") return para([{ text: x.text, bold: true }], { size: 32, center: true });
      if (x.t === "task") return para([{ text: x.text, bold: true }], { before: 200, keep: true });
      if (x.t === "p") return para(x.runs, { size: x.small ? 21 : 24 });
      if (x.t === "lines") return Array.from({ length: x.n }, () => para([{ text: "_".repeat(78) }], { before: 120 })).join("");
      if (x.t === "break") return '<w:p><w:r><w:br w:type="page"/></w:r></w:p>';
      if (x.t === "qr") return para([{ text: `Жауапты сайтта жібер: ${x.url}` }], { size: 21 });
      return tableXml(x);
    })
    .join("");
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1000" w:right="850" w:bottom="1000" w:left="1300" w:header="0" w:footer="0" w:gutter="0"/></w:sectPr></w:body></w:document>`;
}

const STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman" w:eastAsia="Times New Roman"/><w:sz w:val="24"/><w:lang w:val="kk-KZ"/></w:rPr></w:rPrDefault></w:docDefaults></w:styles>`;

const FILES = (doc: string): [string, string][] => [
  ["[Content_Types].xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>`],
  ["_rels/.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`],
  ["word/_rels/document.xml.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`],
  ["word/document.xml", doc],
  ["word/styles.xml", STYLES],
];

const CRC = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf: Buffer) => {
  let c = 0xffffffff;
  for (const byte of buf) c = CRC[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};

/** A minimal zip (deflate, no extras): enough for Word, LibreOffice and Google Docs. */
export function zip(files: [string, string][]): Buffer {
  const local: Buffer[] = [];
  const central: Buffer[] = [];
  let offset = 0;
  for (const [name, text] of files) {
    const raw = Buffer.from(text, "utf8");
    const data = deflateRawSync(raw);
    const fname = Buffer.from(name, "utf8");
    const h = Buffer.alloc(30);
    h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(0x0800, 6); h.writeUInt16LE(8, 8);
    h.writeUInt32LE(0, 10); h.writeUInt32LE(crc32(raw), 14); h.writeUInt32LE(data.length, 18); h.writeUInt32LE(raw.length, 22);
    h.writeUInt16LE(fname.length, 26); h.writeUInt16LE(0, 28);
    const c = Buffer.alloc(46);
    c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(0x0800, 8); c.writeUInt16LE(8, 10);
    c.writeUInt32LE(0, 12); c.writeUInt32LE(crc32(raw), 16); c.writeUInt32LE(data.length, 20); c.writeUInt32LE(raw.length, 24);
    c.writeUInt16LE(fname.length, 28); c.writeUInt32LE(offset, 42);
    local.push(h, fname, data);
    central.push(c, fname);
    offset += h.length + fname.length + data.length;
  }
  const dir = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(dir.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...local, dir, end]);
}

export const sheetDocx = (blocks: Block[]) => zip(FILES(documentXml(blocks)));
