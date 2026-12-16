import { requireRole } from "@/lib/auth";
import { riddleWorks } from "@/lib/queries";
import { PageHead } from "@/components/PageHead";
import { Studio } from "@/components/Studio";

export const metadata = { title: "Шеберхана" };

export default async function StudioPage() {
  await requireRole("student");
  const works = (await riddleWorks()).map(({ slug, title, author, summary }) => ({ slug, title, author, long: summary.length >= 80 }));
  return (
    <div className="flex flex-col gap-6">
      <PageHead title="Шеберхана" sub="Өлең жаз, ЖИ-дің қатесін тап, өз сұрағыңды құр: ойлайтын — сен, ЖИ тек көмектеседі." />
      <Studio works={works} />
    </div>
  );
}
