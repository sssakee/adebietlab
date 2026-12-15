import { requireRole } from "@/lib/auth";
import { PageHead } from "@/components/PageHead";
import { Aitys } from "@/components/Aitys";

export const metadata = { title: "Айтыс" };

export default async function AitysPage() {
  await requireRole("student");
  return (
    <div className="flex flex-col gap-6">
      <PageHead title="Айтыс" sub="Екі ақын, бір экран. Кезекпен шумақ айтыңдар: өлшем мен ұйқасты сайт бірден санайды." />
      <Aitys />
    </div>
  );
}
