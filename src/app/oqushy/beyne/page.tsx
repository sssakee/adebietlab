import { requireRole } from "@/lib/auth";
import { sql } from "@/lib/db";
import { cleanLook, nextUnlock } from "@/lib/avatar";
import { PageHead } from "@/components/PageHead";
import { AvatarPicker } from "@/components/AvatarPicker";

export const metadata = { title: "Менің бейнем" };

export default async function AvatarPage() {
  const u = await requireRole("student");
  const [p] = await sql<{ points: number; avatar: unknown }[]>`select points, avatar from profiles where id = ${u.id}`;
  const next = nextUnlock(p.points);
  return (
    <div className="flex flex-col gap-6">
      <PageHead
        title="Менің бейнем"
        sub={next ? `Ұлттық киім мен бұйым ұпайға ашылады. Келесісі — ${next.name}: тағы ${next.need} ұпай керек.` : "Барлық киім мен бұйым ашылды. Бейнеңді қалауыңша киіндір!"}
        stats={[["Ұпай", p.points]]}
      />
      <AvatarPicker initial={cleanLook(p.avatar, p.points)} points={p.points} />
    </div>
  );
}
