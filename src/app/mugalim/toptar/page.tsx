import { requireRole } from "@/lib/auth";
import { sql } from "@/lib/db";
import { PageHead } from "@/components/PageHead";
import { GroupMaker } from "@/components/GroupMaker";
import { QUOTES } from "@/lib/quotes";

export const metadata = { title: "Топқа бөлу" };

export default async function Groups() {
  const u = await requireRole("teacher");
  const classes = await sql<{ id: string; name: string; names: string[] }[]>`
    select c.id, c.name, coalesce(array_agg(p.full_name order by p.full_name) filter (where p.id is not null), '{}') as names
    from classes c left join class_members m on m.class_id = c.id left join profiles p on p.id = m.student_id
    where c.teacher_id = ${u.id} group by c.id order by c.name`;
  const works = await sql<{ id: string; label: string }[]>`select id, '«' || title || '» — ' || author as label from works order by author, title`;
  return (
    <div className="flex flex-col gap-6">
      <PageHead title="Топқа бөлу" sub="Оқушыларды бір басумен топқа бөліп, топ атауын, рөлдерін және тапсырмасын дайындайды. Карточкаларды басып шығарасыз." quote={QUOTES.oqu} />
      <GroupMaker classes={classes} works={works} />
    </div>
  );
}
