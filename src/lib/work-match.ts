/** The one library work a teacher's title or objective names by its title and its author's first name ("Абай «Қыс»"), or null. */
export function namedWork<W extends { title: string; author: string }>(text: string, works: W[]): W | null {
  const words = (s: string) => ` ${s.toLowerCase().replace(/[«»"'“”„.,:;!?()–—-]/g, " ").replace(/\s+/g, " ").trim()} `;
  const hint = words(text);
  if (!hint.trim()) return null;
  const named = works.filter((w) => hint.includes(words(w.title)) && hint.includes(words(w.author.split(" ")[0])));
  return named.length === 1 ? named[0] : null;
}
