import { sql } from "@/lib/db";
import { log } from "@/lib/telemetry";

export const dynamic = "force-dynamic";

// Liveness + database check for Docker, load balancers and the deploy job.
// `version` is the deployed git commit: the Dockerfile build arg, or what Render / Railway / Vercel set.
const version =
  [process.env.GIT_SHA, process.env.RENDER_GIT_COMMIT, process.env.RAILWAY_GIT_COMMIT_SHA, process.env.VERCEL_GIT_COMMIT_SHA].find(
    (v) => v && v !== "dev",
  ) ?? "dev";

export async function GET() {
  try {
    await sql`select 1`;
    return Response.json({ ok: true, db: "up", version });
  } catch (e) {
    log("error", "Health check: database unreachable", { detail: e instanceof Error ? e.message : String(e) });
    return Response.json({ ok: false, db: "down", version }, { status: 503 });
  }
}
