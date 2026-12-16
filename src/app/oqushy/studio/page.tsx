import { requireRole } from "@/lib/auth";
import { riddleWorks } from "@/lib/queries";
import { PageHead } from "@/components/PageHead";
import { Studio } from "@/components/Studio";
import { SPEAKERS } from "@/lib/personas";

export const metadata = { title: "Шеберхана" };

export default async function StudioPage() {
  await requireRole("student");
  const works = (await riddleWorks()).map(({ slug, title, author, summary }) => ({ slug, title, author, long: summary.length >= 80 }));
  const titles = new Map((await riddleWorks()).map((w) => [w.slug, w.title]));
  const heroes = SPEAKERS.filter((s) => s.id !== "abai" && titles.has(s.works[0])).map((s) => ({ id: s.id, name: s.name, work: titles.get(s.works[0])! }));
  return (
    <div className="flex flex-col gap-6">
      <PageHead title="Шеберхана" sub="Өлең жаз, ЖИ-дің қатесін тап, өз сұрағыңды құр, тұжырымыңа дәлел ізде, мәтініңді талда, кейіпкердің күнделігін жаз: ойлайтын — сен, ЖИ тек көмектеседі." />
      <Studio works={works} heroes={heroes} />
    </div>
  );
}
