// Сынып рулары: four class teams; each student's weekly points go to the team's treasury.
export const CLANS = [
  { name: "Қыран", tone: "bg-primary", soft: "bg-accent-soft" },
  { name: "Барыс", tone: "bg-violet", soft: "bg-violet-soft" },
  { name: "Тұлпар", tone: "bg-red", soft: "bg-red-soft" },
  { name: "Арқар", tone: "bg-green", soft: "bg-green-soft" },
] as const;

/** Shuffled ids dealt round-robin: team sizes differ by at most one. random() is injectable for tests. */
export function dealClans(ids: string[], random: () => number = Math.random): Map<string, number> {
  const a = [...ids];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return new Map(a.map((id, i) => [id, i % CLANS.length]));
}

/** Names pasted from Excel or a list: one per line, first column of a tab-separated row, no duplicates. */
export function parseNames(text: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const line of String(text).split(/\r?\n/)) {
    const name = line.split("\t")[0].replace(/^\s*\d+[.)]\s*/, "").replace(/\s+/g, " ").trim();
    if (name.length < 2 || name.length > 60 || seen.has(name.toLowerCase())) continue;
    seen.add(name.toLowerCase());
    out.push(name);
  }
  return out.slice(0, 60);
}
