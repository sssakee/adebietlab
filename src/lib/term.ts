// Kazakh school criteria-based conversion of a percentage to a 5-point mark, and the two class
// indicators every term report asks for: үлгерім (mark 3 and above) and сапа (4 and 5).

export function mark(pct: number): 2 | 3 | 4 | 5 {
  if (pct >= 85) return 5;
  if (pct >= 65) return 4;
  if (pct >= 40) return 3;
  return 2;
}

export function classIndicators(pcts: number[]) {
  if (!pcts.length) return { progress: 0, quality: 0, counts: { 5: 0, 4: 0, 3: 0, 2: 0 } };
  const counts = { 5: 0, 4: 0, 3: 0, 2: 0 };
  for (const p of pcts) counts[mark(p)]++;
  const pct = (n: number) => Math.round((100 * n) / pcts.length);
  return { progress: pct(pcts.length - counts[2]), quality: pct(counts[5] + counts[4]), counts };
}

export type Trend = { id: string; name: string; recent: number | null; before: number | null; idle: number | null };

/**
 * Ерте ескерту: a student whose last two weeks fell 15 points or more below the two weeks before,
 * or who has done nothing for 14 days. Worst first.
 */
export function earlyWarning(rows: Trend[]) {
  return rows
    .flatMap((r) => {
      const drop = r.recent !== null && r.before !== null ? r.before - r.recent : 0;
      if (drop >= 15) return [{ ...r, why: `нәтижесі ${r.before}% → ${r.recent}%`, weight: drop }];
      if (r.idle === null || r.idle >= 14) return [{ ...r, why: r.idle === null ? "сайтқа әлі кірмеген" : `${r.idle} күн бойы белсенділік жоқ`, weight: r.idle ?? 99 }];
      return [];
    })
    .sort((a, b) => b.weight - a.weight);
}
