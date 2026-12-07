// Next.js calls register() once per server start. OpenTelemetry turns on only where an OTLP
// endpoint is configured (Docker Compose dev stack, the VMs); elsewhere (Vercel) nothing changes.
import type { Instrumentation } from "next";
import { log, record } from "@/lib/telemetry";

export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs" && process.env.OTEL_EXPORTER_OTLP_ENDPOINT) await import("./instrumentation.node");
}

/** Every uncaught server error: one log record (joined to the request's trace) and one metric point. */
export const onRequestError: Instrumentation.onRequestError = (err, request, context) => {
  const route = context.routePath ?? "unknown";
  record("requestErrors", { route, kind: context.routeType });
  log("error", `Server error on ${request.method} ${route}: ${err instanceof Error ? err.message : String(err)}`, { route, method: request.method });
};
