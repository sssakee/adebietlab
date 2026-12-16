import Link from "next/link";
import { ClipboardCheck, GraduationCap, NotebookPen } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { sql } from "@/lib/db";
import { isMock } from "@/lib/ai";
import { PageHead } from "@/components/PageHead";
import { QUOTES } from "@/lib/quotes";
import type { SetKind } from "@/lib/ai/schemas";
import { GenForm } from "./GenForm";
import { NewMethodForm } from "./NewMethodForm";

const KINDS: { kind: SetKind; href: string; title: string; text: string; icon: React.ReactNode }[] = [
  { kind: "lesson", href: "/mugalim/zhasau", title: "Сабаққа арналған тапсырма", text: "Бір деңгейлі жинақ: Блум, Венн, синквейн, тест.", icon: <NotebookPen /> },
  { kind: "bzhb", href: "/mugalim/zhasau/bzhb", title: "БЖБ", text: "Бөлім бойынша жиынтық бағалау: аралас деңгей, дескриптор, балл.", icon: <ClipboardCheck /> },
  { kind: "tzhb", href: "/mugalim/zhasau/tzhb", title: "ТЖБ", text: "Тоқсан бойынша жиынтық бағалау: эссе не талдау тапсырмасымен.", icon: <GraduationCap /> },
];

const SUB: Record<SetKind, string> = {
  lesson: "ЖИ тек сіздің материалға сүйенеді. Бекітпейінше оқушы ештеңе көрмейді.",
  bzhb: "Бөлім бойынша жиынтық бағалау: деңгейлер аралас, әр тапсырмаға дескриптор мен балл.",
  tzhb: "Тоқсан бойынша жиынтық бағалау: соңында эссе не мәтінді талдау тапсырмасы.",
};

/** The task generator for one kind of set; each kind is its own page, picked on the cards at the top. */
export async function GenPage({ kind, title }: { kind: SetKind; title: string }) {
  const u = await requireRole("teacher");
  const methods = await sql<{ id: string; name: string; description: string; own: boolean }[]>`
    select id, name, description, owner_id is not null as own from methods
    where owner_id is null or owner_id = ${u.id} order by owner_id nulls first, name`;
  const works = await sql<{ id: string; label: string }[]>`select id, '«' || title || '» — ' || author as label from works order by author, title`;
  return (
    <div className="flex flex-col gap-6">
      <PageHead title={title} sub={SUB[kind]} quote={QUOTES.ulgi} />
      <nav aria-label="Жұмыс түрі" className="grid gap-3 md:grid-cols-3">
        {KINDS.map((k) => (
          <Link key={k.kind} href={k.href} data-nav="tab" aria-current={k.kind === kind ? "page" : undefined}
            className="card flex items-start gap-4 p-5 transition-[translate,background-color] hover:-translate-y-0.5 aria-[current=page]:bg-primary aria-[current=page]:text-on-color">
            <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-accent-soft text-primary-dark [&>svg]:size-6" aria-hidden="true">{k.icon}</span>
            <span className="min-w-0">
              <span className="block text-lg font-bold leading-tight">{k.title}</span>
              <span className="mt-1 block text-sm opacity-80">{k.text}</span>
            </span>
          </Link>
        ))}
      </nav>
      {isMock() && <p className="rounded-2xl bg-gold-soft p-3 text-sm font-bold">Демо режим (AI_MOCK): тапсырмалар ЖИ-сіз, ережемен жасалады. Нақты ЖИ үшін .env файлына кілт қойыңыз.</p>}
      <GenForm kind={kind} methods={methods} works={works} />
      <NewMethodForm />
    </div>
  );
}
