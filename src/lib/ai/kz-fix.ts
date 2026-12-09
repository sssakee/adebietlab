// Fixes the Kazakh mistakes the free models keep making, after the model and before the student sees it.
// Only sure, mechanical fixes: a wrong word form or a calque with one right replacement. Add new ones
// here when a real answer shows them, with a test in kz-fix.test.ts.

// Latin letters that look Cyrillic, typed inside a Cyrillic word («кейiпкер» with Latin i, «aқын» with Latin a).
const LOOKALIKE: Record<string, string> = { a: "а", e: "е", o: "о", p: "р", c: "с", x: "х", y: "у", i: "і", A: "А", E: "Е", O: "О", P: "Р", C: "С", X: "Х", H: "Н", K: "К", M: "М", T: "Т", B: "В", I: "І" };
const CYR = "\\p{Script=Cyrillic}";
const MIXED = new RegExp(`(?<=${CYR})[aeopcxyiAEOPCXHKMTBI]+|[aeopcxyiAEOPCXHKMTBI]+(?=${CYR})`, "gu");

// [wrong, right]: whole words only. Case of the first letter is kept.
const WORDS: [string, string][] = [
  ["айтышы", "айтшы"],
  ["көршы", "көрші"],
  ["келшы", "келші"],
];
// [pattern, right]: calques with one sure replacement.
const PHRASES: [RegExp, string][] = [
  [/(?<!\p{L})жұмыс жаса(у|ды|дың|дық|ған|ап|йды|йсың|йсыз|ңдар|саң|сақ)(?!\p{L})/gu, "жұмыс істе$1"],
  [/(?<!\p{L})орын алды(?!\p{L})/gu, "болды"],
  [/(?<!\p{L})орын алады(?!\p{L})/gu, "болады"],
  [/(?<!\p{L})орын алған(?!\p{L})/gu, "болған"],
];

const keepCase = (from: string, to: string) => (from[0] === from[0].toUpperCase() ? to[0].toUpperCase() + to.slice(1) : to);

// «жаса-» has back vowels, «істе-» front ones: the ending changes with it.
const SOFT: Record<string, string> = { у: "у", ды: "ді", дың: "дің", дық: "дік", ған: "ген", ап: "п", йды: "йді", йсың: "йсің", йсыз: "йсіз", ңдар: "ңдер", саң: "сең", сақ: "сек" };

export function fixKazakh(t: string) {
  let s = t.replace(MIXED, (m) => [...m].map((c) => LOOKALIKE[c] ?? c).join(""));
  for (const [re, to] of PHRASES) s = s.replace(re, (...m) => to.replace("$1", SOFT[m[1]] ?? m[1] ?? ""));
  for (const [w, to] of WORDS) s = s.replace(new RegExp(`(?<!\\p{L})${w}(?!\\p{L})`, "giu"), (m) => keepCase(m, to));
  return s;
}
