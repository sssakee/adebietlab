"use client";
import { useState, useTransition } from "react";
import { createPortal } from "react-dom";
import {
  Bird, BookOpen, Cloud, Compass, Crown, Droplet, Feather, Flame, Flower2, Gem, Heart, Lamp, Leaf, Moon, Mountain, Music,
  Printer, Rainbow, Scroll, Shield, Shuffle, Snowflake, Sparkles, Star, Sun, Tent, Trees, Waves, Wheat, Wind, Zap,
} from "lucide-react";
import { planGroups } from "@/app/mugalim/actions";
import { groupCount, METHODS, parseNames, ROLES, split, THEMES, type GroupIcon, type Method } from "@/lib/groups";

const ICON: Record<GroupIcon, React.ComponentType<{ className?: string }>> = {
  snowflake: Snowflake, flower: Flower2, sun: Sun, leaf: Leaf, moon: Moon, star: Star, cloud: Cloud, zap: Zap, rainbow: Rainbow,
  mountain: Mountain, waves: Waves, trees: Trees, wheat: Wheat, droplet: Droplet, wind: Wind, feather: Feather, book: BookOpen,
  music: Music, lamp: Lamp, scroll: Scroll, heart: Heart, crown: Crown, flame: Flame, bird: Bird, tent: Tent, shield: Shield,
  compass: Compass, gem: Gem,
};
// One colour per group, from the theme tokens (dark mode keeps working).
const COLOR = [
  "bg-primary text-on-color", "bg-green text-on-color", "bg-gold text-on-gold", "bg-magenta text-on-color",
  "bg-violet text-on-color", "bg-red text-on-color", "bg-navy text-on-color", "bg-primary-dark text-on-color",
];

type Look = { name: string; icon: GroupIcon; motto?: string; task?: string };
type Group = { look: Look; members: string[] };
type Klass = { id: string; name: string; names: string[] };

export function GroupMaker({ classes, works }: { classes: Klass[]; works: { id: string; label: string }[] }) {
  const [names, setNames] = useState("");
  const [by, setBy] = useState<"groups" | "size">("groups");
  const [n, setN] = useState(4);
  const [method, setMethod] = useState<Method>("random");
  const [theme, setTheme] = useState<string>("ai");
  const [topic, setTopic] = useState("");
  const [workId, setWorkId] = useState("");
  const [grade, setGrade] = useState(7);
  const [roles, setRoles] = useState(true);
  const [groups, setGroups] = useState<Group[]>([]);
  const [error, setError] = useState("");
  const [round, setRound] = useState(0);
  const [pending, start] = useTransition();

  const list = parseNames(names);
  const k = groupCount(list.length, by, n);

  function deal(looks: Look[]) {
    setGroups(split(list, k, method).map((members, i) => ({ look: looks[i % looks.length], members })));
    setRound((r) => r + 1);
  }

  function make() {
    setError("");
    if (list.length < 2) return setError("Кемінде екі оқушының аты-жөнін жазыңыз (әр жолға біреу) немесе сыныпты таңдаңыз.");
    if (k < 2) return setError("Топ саны кемінде екеу болуы керек: санын не топ көлемін өзгертіңіз.");
    if (theme !== "ai") {
      return deal(THEMES.find((t) => t.id === theme)!.groups);
    }
    start(async () => {
      const r = await planGroups({ topic, workId, count: k, grade });
      if (r.error || !r.plan) return setError(r.error ?? "ЖИ жауап бермеді.");
      deal(r.plan.groups);
    });
  }

  // The same groups' looks, members dealt again: no new AI request.
  const reshuffle = () => deal(groups.map((g) => g.look));

  function print() {
    const root = document.documentElement;
    const theme = root.dataset.theme;
    root.dataset.theme = "light"; // paper is white whatever the screen theme
    window.print();
    root.dataset.theme = theme;
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-6 xl:grid-cols-2">
        <section className="card flex flex-col gap-4" aria-labelledby="g1">
          <h2 id="g1" className="text-xl font-bold">1. Оқушылар</h2>
          {classes.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {classes.map((c) => (
                <button key={c.id} type="button" className="chip min-h-10 px-4 text-sm" onClick={() => setNames(c.names.join("\n"))} disabled={!c.names.length}>
                  {c.name} <span className="num ml-2 text-muted">{c.names.length}</span>
                </button>
              ))}
            </div>
          )}
          <div>
            <label htmlFor="gn" className="label">Аты-жөні, әр жолға біреу</label>
            <textarea id="gn" rows={9} value={names} onChange={(e) => setNames(e.target.value)} className="field" placeholder={"Айару Сәрсенова\nДана Ермекова\nМирас Қайратұлы\n…"} />
            <p className="mt-1 text-sm text-muted" role="status">Оқушы саны: <b className="num text-ink">{list.length}</b> · топ: <b className="num text-ink">{k}</b></p>
          </div>
        </section>

        <section className="card flex flex-col gap-4" aria-labelledby="g2">
          <h2 id="g2" className="text-xl font-bold">2. Бөлу тәсілі</h2>
          <fieldset className="grid gap-2 sm:grid-cols-3">
            <legend className="label">Тәсіл</legend>
            {METHODS.map((m) => (
              <label key={m.id} className="chip cursor-pointer flex-col items-start gap-0.5 py-3">
                <input type="radio" name="gm" className="sr-only" checked={method === m.id} onChange={() => setMethod(m.id)} />
                <span>{m.label}</span>
                <span className="text-xs font-medium text-muted">{m.text}</span>
              </label>
            ))}
          </fieldset>
          <div className="flex flex-wrap items-end gap-3">
            <div className="flex gap-1 rounded-2xl bg-soft p-1" role="group" aria-label="Неге қарай бөлу">
              <button type="button" aria-pressed={by === "groups"} onClick={() => setBy("groups")} className="rounded-xl px-4 py-2 text-sm font-bold aria-pressed:bg-surface aria-pressed:shadow-sm">Топ саны</button>
              <button type="button" aria-pressed={by === "size"} onClick={() => setBy("size")} className="rounded-xl px-4 py-2 text-sm font-bold aria-pressed:bg-surface aria-pressed:shadow-sm">Топтағы адам саны</button>
            </div>
            <div>
              <label htmlFor="gk" className="sr-only">{by === "groups" ? "Топ саны" : "Топтағы адам саны"}</label>
              <input id="gk" type="number" min={2} max={by === "groups" ? 8 : 15} value={n} onChange={(e) => setN(Number(e.target.value) || 2)} className="field w-24 px-3" />
            </div>
            <label className="flex min-h-11 cursor-pointer items-center gap-2 font-bold">
              <input type="checkbox" checked={roles} onChange={(e) => setRoles(e.target.checked)} className="size-5 accent-primary" /> Рөлдер бөлу
            </label>
          </div>
          <fieldset>
            <legend className="label">Топ атаулары мен көрнекілік</legend>
            <div className="flex flex-wrap gap-2">
              <label className="chip cursor-pointer gap-2 text-sm">
                <input type="radio" name="gt" className="sr-only" checked={theme === "ai"} onChange={() => setTheme("ai")} />
                <Sparkles className="size-4" aria-hidden="true" /> ЖИ тақырыпқа сай жасасын
              </label>
              {THEMES.map((t) => (
                <label key={t.id} className="chip cursor-pointer text-sm">
                  <input type="radio" name="gt" className="sr-only" checked={theme === t.id} onChange={() => setTheme(t.id)} />
                  {t.label}
                </label>
              ))}
            </div>
          </fieldset>
          {theme === "ai" && (
            <div className="grid gap-3 rounded-2xl bg-accent-soft p-4 sm:grid-cols-[1fr_1fr_90px]">
              <div>
                <label htmlFor="gtp" className="label">Сабақ тақырыбы</label>
                <input id="gtp" value={topic} onChange={(e) => setTopic(e.target.value)} maxLength={200} className="field" placeholder="Абай, «Қыс»: кейіптеу" />
              </div>
              <div>
                <label htmlFor="gw" className="label">немесе шығарма</label>
                <select id="gw" value={workId} onChange={(e) => setWorkId(e.target.value)} className="field">
                  <option value="">— таңдалмаған —</option>
                  {works.map((w) => <option key={w.id} value={w.id}>{w.label}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="gg" className="label">Сынып</label>
                <select id="gg" value={grade} onChange={(e) => setGrade(Number(e.target.value))} className="field px-3">
                  {[5, 6, 7, 8, 9, 10, 11].map((g) => <option key={g}>{g}</option>)}
                </select>
              </div>
              <p className="text-xs text-muted sm:col-span-3">ЖИ әр топқа атау, эмблема, ұран және бөлек тапсырма жазады. Оқушылардың аты ЖИ-ге жіберілмейді.</p>
            </div>
          )}
        </section>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={make} disabled={pending} className="btn-primary h-14 gap-2 px-8">
          <Shuffle className="size-5" aria-hidden="true" /> {pending ? "ЖИ топтарды жасап жатыр…" : "Топқа бөлу"}
        </button>
        {groups.length > 0 && (
          <>
            <button type="button" onClick={reshuffle} disabled={pending} className="btn-ghost h-14 gap-2 px-6">Қайта араластыру</button>
            <button type="button" onClick={print} className="btn-gold h-14 gap-2 px-6"><Printer className="size-5" aria-hidden="true" /> Басып шығару / PDF</button>
          </>
        )}
        <p role="alert" aria-live="polite" className="text-sm font-bold text-red-ink">{error}</p>
      </div>

      {groups.length > 0 && (
        <section aria-label="Топтар" className="grid gap-4 md:grid-cols-2 2xl:grid-cols-4" key={round}>
          {groups.map((g, i) => <GroupCard key={i} g={g} i={i} roles={roles} />)}
        </section>
      )}
      {groups.length > 0 && typeof document !== "undefined" && createPortal(<PrintSheet groups={groups} roles={roles} />, document.body)}
    </div>
  );
}

function Emblem({ icon, i, big }: { icon: GroupIcon; i: number; big?: boolean }) {
  const I = ICON[icon];
  return (
    <span className={`grid shrink-0 place-items-center rounded-full ${COLOR[i % COLOR.length]} ${big ? "size-28" : "size-14"}`} aria-hidden="true">
      <I className={big ? "size-16" : "size-8"} />
    </span>
  );
}

function GroupCard({ g, i, roles }: { g: Group; i: number; roles: boolean }) {
  return (
    <article className="deal card flex flex-col gap-3 p-5" style={{ "--i": i } as React.CSSProperties}>
      <header className="flex items-center gap-3">
        <Emblem icon={g.look.icon} i={i} />
        <div className="min-w-0">
          <p className="text-xs font-bold text-muted">{i + 1}-топ</p>
          <h3 className="text-xl font-bold leading-tight">{g.look.name}</h3>
          {g.look.motto && <p className="text-sm italic text-muted">{g.look.motto}</p>}
        </div>
      </header>
      <ul className="flex flex-col gap-1.5">
        {g.members.map((m, j) => (
          <li key={m} className="flex items-center justify-between gap-2 rounded-xl bg-soft px-3 py-2 font-bold">
            <span className="min-w-0">{m}</span>
            {roles && j < ROLES.length && <span className="tag shrink-0 bg-surface text-xs text-primary-dark" title={ROLES[j].text}>{ROLES[j].name}</span>}
          </li>
        ))}
      </ul>
      {g.look.task && (
        <p className="rounded-xl bg-accent-soft p-3 text-sm"><b>Тапсырма: </b>{g.look.task}</p>
      )}
    </article>
  );
}

/** What goes on paper: one poster per group (two on a page), then lot cards to cut out and draw from a bag. */
function PrintSheet({ groups, roles }: { groups: Group[]; roles: boolean }) {
  const pairs = Array.from({ length: Math.ceil(groups.length / 2) }, (_, p) => groups.slice(p * 2, p * 2 + 2));
  const lots = groups.flatMap((g, i) => g.members.map(() => ({ look: g.look, i })));
  return (
    <div className="print-sheet text-ink">
      {pairs.map((pair, p) => (
        <div key={p} className="print-page flex flex-col gap-[8mm]">
          {pair.map((g, j) => {
            const i = p * 2 + j;
            return (
              <section key={i} className="flex h-[128mm] flex-col gap-4 rounded-[8mm] border-[1.5mm] border-line p-[8mm]">
                <header className="flex items-center gap-6">
                  <Emblem icon={g.look.icon} i={i} big />
                  <div>
                    <p className="text-lg font-bold text-muted">{i + 1}-топ</p>
                    <h2 className="text-5xl font-bold leading-tight">{g.look.name}</h2>
                    {g.look.motto && <p className="mt-1 text-lg italic">{g.look.motto}</p>}
                  </div>
                </header>
                <ol className="grid grid-cols-2 gap-x-6 gap-y-1 text-lg">
                  {g.members.map((m, k) => (
                    <li key={m}><b>{m}</b>{roles && k < ROLES.length && <span className="text-muted"> — {ROLES[k].name}</span>}</li>
                  ))}
                </ol>
                {g.look.task && <p className="mt-auto rounded-[4mm] bg-accent-soft p-4 text-base"><b>Топтық тапсырма: </b>{g.look.task}</p>}
              </section>
            );
          })}
        </div>
      ))}
      <div className="print-page">
        <h2 className="mb-[4mm] text-xl font-bold">Жеребе карточкалары: қиып алып, оқушыларға таңдатыңыз</h2>
        <div className="grid grid-cols-3 gap-[3mm]">
          {lots.map((l, x) => (
            <div key={x} className="flex h-[52mm] flex-col items-center justify-center gap-2 rounded-[4mm] border-[0.6mm] border-dashed border-muted text-center">
              <Emblem icon={l.look.icon} i={l.i} />
              <b className="text-xl">{l.look.name}</b>
            </div>
          ))}
        </div>
      </div>
      {roles && (
        <div className="print-page">
          <h2 className="mb-[4mm] text-xl font-bold">Рөлдер</h2>
          <ul className="grid grid-cols-2 gap-[3mm]">
            {ROLES.map((r) => (
              <li key={r.name} className="rounded-[4mm] border-[0.6mm] border-line p-[5mm]"><b className="block text-2xl">{r.name}</b>{r.text}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
