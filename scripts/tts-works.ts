// npm run tts:works — speaks every work overview once and keeps it in work_audio, so students never
// wait for (or spend their AI limit on) an overview. Run after adding works; already made ones are skipped.
import { sql } from "../src/lib/db";
import { speakOnce, ttsReady } from "../src/lib/tts";

async function main() {
  if (!ttsReady()) throw new Error("AZURE_SPEECH_KEY мен AZURE_SPEECH_REGION (не ELEVENLABS_API_KEY) керек.");
  const works = await sql<{ id: string; title: string; author: string; summary: string }[]>`
    select w.id, w.title, w.author, w.summary from works w where length(w.summary) >= 80 and not exists (select 1 from work_audio a where a.work_id = w.id) order by w.title`;
  let chars = 0;
  for (const w of works) {
    const text = `«${w.title}». ${w.author}.\n\n${w.summary.slice(0, 2500)}`;
    const mp3 = await speakOnce(text, "narrator", "best");
    await sql`insert into work_audio (work_id, mp3) values (${w.id}, ${mp3}) on conflict do nothing`;
    chars += text.length;
    console.log(`✓ ${w.title} (${text.length} таңба)`);
  }
  console.log(`Дайын: ${works.length} шығарма, ${chars} таңба.`);
  await sql.end();
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
