import { Glossed } from "./Glossed";

/** A public-domain poem laid out like a book page: stanzas, numbered lines (for «3-жол» in answers), glossed words. */
export function PoemPage({ text }: { text: string }) {
  let n = 0;
  const stanzas = text.trim().split(/\n\s*\n/).map((st) => st.split("\n").map((l) => ({ l: l.trim(), n: ++n })));
  return (
    <div className="book-page rounded-2xl border-2 border-kiiz-line bg-kiiz px-6 py-8 sm:px-10">
      {stanzas.map((st, i) => (
        <ol key={i} className="mb-6 last:mb-0" start={st[0].n}>
          {st.map(({ l, n }) => (
            <li key={n} className="grid grid-cols-[2rem_1fr] items-baseline">
              <span className="num select-none text-right text-xs text-muted pr-3" aria-hidden="true">{n % 4 === 0 || n === 1 ? n : ""}</span>
              <span><Glossed text={l} /></span>
            </li>
          ))}
        </ol>
      ))}
    </div>
  );
}
