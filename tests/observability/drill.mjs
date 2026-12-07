// Alert drill, run by CI with the database stopped (firing) and started again (resolved):
//   node tests/observability/drill.mjs firing|resolved
// Waits until Grafana's "app-down" alert reaches the AI on-call agent, then prints the agent's
// investigation and saves it to tests/observability/out/.
import { mkdir, writeFile } from "node:fs/promises";

const want = process.argv[2];
const ONCALL = process.env.ONCALL_URL ?? "http://localhost:8080";
const deadline = Date.now() + 300_000;
// Only an incident that starts after the drill began counts (a start-up blip may have opened an earlier one).
const since = Number(process.env.DRILL_SINCE ?? 0);
const out = new URL("./out/", import.meta.url);

while (Date.now() < deadline) {
  const list = await fetch(`${ONCALL}/incidents`).then((r) => r.json()).catch(() => []);
  const inc = list.findLast((i) => i.alert?.uid === "app-down" && Date.parse(i.startedAt) >= since);
  if (want === "firing" && inc?.report) {
    console.log(`Incident ${inc.title} · ${inc.mode} · ${inc.steps.length} tool calls`);
    for (const s of inc.steps) console.log(`  ${s.tool} ${JSON.stringify(s.args)} → ${JSON.stringify(s.result).slice(0, 160)}`);
    console.log(JSON.stringify(inc.report, null, 2));
    if (inc.steps.length < 3) throw new Error("the agent filed a report without investigating");
    if (!inc.steps.some((s) => s.tool === "get_app_health")) throw new Error("the agent never checked app health");
    await mkdir(out, { recursive: true });
    await writeFile(new URL("incident.json", out), JSON.stringify(inc, null, 2));
    process.exit(0);
  }
  if (want === "resolved" && inc?.status === "resolved") {
    console.log(`Resolved at ${inc.resolvedAt}`);
    process.exit(0);
  }
  await new Promise((r) => setTimeout(r, 5000));
}
console.error(`Timed out waiting for the app-down incident to be ${want}`);
process.exit(1);
