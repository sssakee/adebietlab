"use server";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { sql } from "@/lib/db";
import { addPoints, dayBefore, riddleWorks, today } from "@/lib/queries";
import { RIDDLE_TRIES, riddleFor } from "@/lib/riddle";

export type GuessResult = { ok: boolean; done: boolean; answer?: { slug: string; title: string; author: string }; gained?: number } | { error: string };

/** Checks a guess here, so the answer never reaches the browser before the riddle is over. */
export async function guessRiddle(day: string, slug: string, tries: number): Promise<GuessResult> {
  const u = await requireRole("student");
  const d = await today();
  if (day !== d && day !== dayBefore(d, 1)) return { error: "Жұмбақ ескірді. Бетті жаңарт: жаңа жұмбақ шықты." };
  if (!Number.isInteger(tries) || tries < 1 || tries > RIDDLE_TRIES) return { error: "Әрекет саны дұрыс емес." };
  const works = await riddleWorks();
  const r = riddleFor(works, day);
  if (!r) return { error: "Бүгін жұмбақ жоқ." };
  const ok = slug === r.slug;
  const done = ok || tries >= RIDDLE_TRIES;
  if (!done) return { ok, done };
  const w = works.find((x) => x.slug === r.slug)!;
  // Five stars on the first try, one on the last; once a day.
  const score = ok ? RIDDLE_TRIES + 1 - tries : 0;
  const quiz = `zhumbaq:${day}`;
  const [first] = await sql`insert into quiz_results (student_id, quiz, best, total) values (${u.id}, ${quiz}, ${score}, ${RIDDLE_TRIES})
    on conflict (student_id, quiz) do nothing returning 1`;
  const gained = first ? score : 0;
  await addPoints(u.id, gained, quiz);
  revalidatePath("/oqushy", "layout");
  return { ok, done, gained, answer: { slug: w.slug, title: w.title, author: w.author } };
}
