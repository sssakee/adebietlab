import { Undo2 } from "lucide-react";
import { sql } from "@/lib/db";
import { undoDelete } from "@/app/mugalim/actions";
import { Submit } from "./Submit";

/** «Қайтару»: the teacher's last deletion here (within ten minutes) can be put back in one tap. */
export async function UndoBar({ teacherId, tbl, setId }: { teacherId: string; tbl: "tasks" | "class_notes"; setId?: string }) {
  const [x] = await sql<{ id: string; label: string }[]>`
    select id, label from undo_log where teacher_id = ${teacherId} and tbl = ${tbl} and created_at > now() - interval '10 minutes'
      and (${setId ?? null}::uuid is null or data->>'set_id' = ${setId ?? ""})
    order by created_at desc limit 1`;
  if (!x) return null;
  return (
    <form action={undoDelete.bind(null, x.id)} role="status" className="pop flex flex-wrap items-center gap-3 rounded-2xl bg-navy p-3 pl-5 text-white">
      <span className="min-w-0 flex-1 truncate text-sm font-bold">Өшірілді: «{x.label}»</span>
      <Submit className="btn-gold h-10 px-4"><Undo2 className="size-4" aria-hidden="true" /> Қайтару</Submit>
    </form>
  );
}
