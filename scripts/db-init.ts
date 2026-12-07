// Container start-up: wait for Postgres, then load the schema + demo data only if the database is empty.
// Bundled by the Dockerfile into docker/db-init.mjs; seed.ts is bundled next to it as docker/seed.mjs.
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import postgres from "postgres";

const sql = postgres(process.env.DATABASE_URL ?? "postgres://app:app@localhost:5432/adebietlab", { prepare: false, max: 1, onnotice: () => {} });

let table: string | null = null;
for (let i = 1; ; i++) {
  try {
    [{ table }] = await sql<{ table: string | null }[]>`select to_regclass('app.profiles')::text as table`;
    break;
  } catch (e) {
    if (i === 30) throw e;
    console.log(`Дерекқор күтілуде (${i}/30)…`);
    await new Promise((r) => setTimeout(r, 2000));
  }
}
await sql.end();

if (table) console.log("Дерекқор дайын, демо деректер қайта жүктелмейді.");
else execFileSync(process.execPath, [fileURLToPath(new URL("./seed.mjs", import.meta.url))], { stdio: "inherit" });
