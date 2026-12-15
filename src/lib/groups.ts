// Splitting a class into groups: pure rules, no AI. The AI (prompts/groups.ts) only names the groups and writes their tasks.

export const GROUP_ICONS = [
  "snowflake", "flower", "sun", "leaf", "moon", "star", "cloud", "zap", "rainbow", "mountain", "waves", "trees",
  "wheat", "droplet", "wind", "feather", "book", "music", "lamp", "scroll", "heart", "crown", "flame", "bird",
  "tent", "shield", "compass", "gem",
] as const;
export type GroupIcon = (typeof GROUP_ICONS)[number];

export type GroupLook = { name: string; icon: GroupIcon };
export type Theme = { id: string; label: string; groups: GroupLook[] };

/** Ready-made sets of group names with an emblem each; a class needs at most eight groups. */
export const THEMES: Theme[] = [
  { id: "mausym", label: "Жыл мезгілдері", groups: [{ name: "Қыс", icon: "snowflake" }, { name: "Көктем", icon: "flower" }, { name: "Жаз", icon: "sun" }, { name: "Күз", icon: "leaf" }, { name: "Наурыз", icon: "rainbow" }, { name: "Шілде", icon: "flame" }, { name: "Қараша", icon: "cloud" }, { name: "Сәуір", icon: "droplet" }] },
  { id: "aspan", label: "Аспан әлемі", groups: [{ name: "Күн", icon: "sun" }, { name: "Ай", icon: "moon" }, { name: "Жұлдыз", icon: "star" }, { name: "Бұлт", icon: "cloud" }, { name: "Найзағай", icon: "zap" }, { name: "Кемпірқосақ", icon: "rainbow" }, { name: "Шолпан", icon: "gem" }, { name: "Темірқазық", icon: "compass" }] },
  { id: "tabigat", label: "Туған жер табиғаты", groups: [{ name: "Тау", icon: "mountain" }, { name: "Өзен", icon: "waves" }, { name: "Орман", icon: "trees" }, { name: "Дала", icon: "wheat" }, { name: "Көл", icon: "droplet" }, { name: "Самал", icon: "wind" }, { name: "Бәйтерек", icon: "leaf" }, { name: "Қыран", icon: "bird" }] },
  { id: "adebiet", label: "Әдебиет әлемі", groups: [{ name: "Қаламгерлер", icon: "feather" }, { name: "Кітапсүйерлер", icon: "book" }, { name: "Домбырашылар", icon: "music" }, { name: "Шамшырақ", icon: "lamp" }, { name: "Жыршылар", icon: "scroll" }, { name: "Шешендер", icon: "crown" }, { name: "Ақындар", icon: "heart" }, { name: "Сыншылар", icon: "shield" }] },
  { id: "dala", label: "Ұлы дала", groups: [{ name: "Киіз үй", icon: "tent" }, { name: "Батырлар", icon: "shield" }, { name: "Тұлпарлар", icon: "wind" }, { name: "Бүркіттер", icon: "bird" }, { name: "Шаңырақ", icon: "sun" }, { name: "Алтын сақа", icon: "gem" }, { name: "Би-шешендер", icon: "crown" }, { name: "Көшпенділер", icon: "compass" }] },
];

/** Roles inside a group, handed out in this order; a group of three gets the first three. */
export const ROLES = [
  { name: "Спикер", text: "топтың жауабын сыныпқа айтады" },
  { name: "Хатшы", text: "ойларды жазып отырады" },
  { name: "Уақыт сақшысы", text: "уақытты бақылайды" },
  { name: "Дәйексөз іздеуші", text: "мәтіннен дәлел табады" },
  { name: "Суретші", text: "постер не кесте салады" },
  { name: "Сыншы", text: "«Неге?» деп сұрап, жауапты тексереді" },
];

export type Method = "random" | "count" | "abc";
export const METHODS: { id: Method; label: string; text: string }[] = [
  { id: "random", label: "Кездейсоқ", text: "Тізім араластырылып, тең бөлінеді" },
  { id: "count", label: "Санап шығу", text: "1, 2, 3… деп тізім ретімен санайды" },
  { id: "abc", label: "Әліпби бойынша", text: "Аты-жөні ретімен топ-топқа" },
];

/** One name per line; numbering, bullets and repeats dropped. */
export function parseNames(text: string): string[] {
  const seen = new Set<string>();
  return text
    .split(/[\n,;]+/)
    .map((s) => s.replace(/^\s*(\d+[.)]|[-•*])\s*/, "").replace(/\s+/g, " ").trim().slice(0, 60))
    .filter((s) => s && !seen.has(s.toLowerCase()) && seen.add(s.toLowerCase()));
}

/** Fisher–Yates with a given random source, so a test can fix the order. */
export function shuffle<T>(xs: T[], rnd: () => number = Math.random): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** How many groups: by a number of groups, or by a group size (the last group never ends up alone). */
export function groupCount(students: number, by: "groups" | "size", n: number): number {
  if (students < 1) return 0;
  const k = by === "groups" ? n : Math.max(1, Math.round(students / Math.max(1, n)));
  return Math.max(1, Math.min(8, students, k));
}

/** Splits names into k groups whose sizes differ by at most one. */
export function split(names: string[], k: number, method: Method, rnd: () => number = Math.random): string[][] {
  const groups: string[][] = Array.from({ length: k }, () => []);
  if (!k) return groups;
  if (method === "count") {
    names.forEach((n, i) => groups[i % k].push(n));
    return groups;
  }
  const order = method === "abc" ? [...names].sort((a, b) => a.localeCompare(b, "kk")) : shuffle(names, rnd);
  const base = Math.floor(order.length / k), extra = order.length % k;
  let at = 0;
  for (let g = 0; g < k; g++) {
    const size = base + (g < extra ? 1 : 0);
    groups[g] = order.slice(at, at + size);
    at += size;
  }
  return groups;
}
