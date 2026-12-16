// Every genre has its own colour, the same on the cover, the tag and the work's page (only tokens,
// so the dark theme holds): epics in red and gold, lyric poetry in blue, tales in green.

export type GenreTone = { solid: string; soft: string; ink: string; name: string };

const TONES: { test: RegExp; tone: GenreTone }[] = [
  { test: /батыр/i, tone: { name: "эпос", solid: "bg-red", soft: "bg-red-soft", ink: "text-red-ink" } },
  { test: /лиро/i, tone: { name: "жыр", solid: "bg-magenta", soft: "bg-violet-soft", ink: "text-magenta" } },
  { test: /ертегі|мысал/i, tone: { name: "ертегі", solid: "bg-green", soft: "bg-green-soft", ink: "text-green-ink" } },
  { test: /аңыз|толғау/i, tone: { name: "аңыз", solid: "bg-violet", soft: "bg-violet-soft", ink: "text-violet" } },
  { test: /роман|проза|әңгіме/i, tone: { name: "проза", solid: "bg-gold", soft: "bg-gold-soft", ink: "text-ink" } },
  { test: /.*/, tone: { name: "өлең", solid: "bg-primary", soft: "bg-accent-soft", ink: "text-primary-dark" } },
];

export const genreTone = (genre: string) => TONES.find((t) => t.test.test(genre))!.tone;
