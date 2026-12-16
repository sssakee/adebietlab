// «Тіл кеңесшісі»: points to calques and common slips in a student's own writing. It does not correct:
// the student reads the hint and rewrites the sentence. The same calques KZ_STYLE forbids the AI to use.
// Add a rule only for a phrase that is wrong in every context, with a test in style-check.test.ts.

export type StyleNote = { found: string; hint: string };

const W = "(?<!\\p{L})";
const E = "(?!\\p{L})";
const RULES: [RegExp, string][] = [
  [new RegExp(`${W}жұмыс жаса\\p{L}*`, "giu"), "Орысшадан калька («работать делать»): «жұмыс істеу» деп жаз."],
  [new RegExp(`${W}орын ал(ды|ады|ған|уда)${E}`, "giu"), "Калька («имело место»): «болды», «болады» деп жаз."],
  [new RegExp(`${W}болып табыла(ды|тын)${E}`, "giu"), "Ресми калька («является»): сызықшамен не «— ол…» деп қысқа жаз."],
  [new RegExp(`${W}көмек көрсет\\p{L}*`, "giu"), "«Көмектесу» деген бір сөз табиғирақ."],
  [new RegExp(`${W}назар аудар(ыңыз|ыңдар)${E}`, "giu"), "Шығармада мұндай бұйрықтың орнына ойыңды тікелей айт."],
  [new RegExp(`${W}(?:айтышы|көршы|келшы)${E}`, "giu"), "Бұйрық рай қате жазылған: «айтшы», «көрші», «келші»."],
  [new RegExp(`${W}(?:короче|типа|вообще|кстати|просто)${E}`, "giu"), "Орысша сөз: қазақша баламасын тап («қысқасы», «шынында», «айтпақшы»)."],
  [new RegExp(`${W}(?:кейін|соң) (?:кейін|соң)${E}`, "giu"), "Бір мағыналы сөз қатар қайталанды."],
  [/(\p{L}{3,})\s+\1(?!\p{L})/giu, "Бір сөз қатар қайталанды. Әдейі болса, сызықшамен жаз («қайта-қайта»)."],
];

export function styleNotes(text: string): StyleNote[] {
  const seen = new Set<string>();
  const out: StyleNote[] = [];
  for (const [re, hint] of RULES)
    for (const m of text.matchAll(re)) {
      const key = m[0].toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ found: m[0], hint });
    }
  return out.slice(0, 5);
}
