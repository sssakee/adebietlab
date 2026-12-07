// Application metrics and logs (OpenTelemetry API). Without a configured SDK every call is a no-op,
// so this is safe everywhere. Metric names become Prometheus names: adebietlab.logins → adebietlab_logins_total.
// Every point carries `env` (APP_ENV: development | production) so one dashboard serves both environments.
import { metrics, type Attributes } from "@opentelemetry/api";
import { logs, SeverityNumber } from "@opentelemetry/api-logs";

const ENV = process.env.APP_ENV ?? (process.env.NODE_ENV === "production" ? "production" : "development");

const COUNTERS = {
  logins: ["adebietlab.logins", "Sign-in attempts by role and result", "{attempt}"],
  aiRequests: ["adebietlab.ai.requests", "AI requests by feature (students' count against their daily quota)", "{request}"],
  aiTokens: ["adebietlab.ai.tokens", "AI tokens used, by direction", "{token}"],
  aiProviderCalls: ["adebietlab.ai.provider.calls", "Calls to the AI provider by model and outcome", "{call}"],
  chatBlocked: ["adebietlab.chat.blocked", "Chat messages stopped by the safety filter", "{message}"],
  submissions: ["adebietlab.submissions", "Assignments submitted by students", "{submission}"],
  labChecks: ["adebietlab.lab.checks", "Lab tool checks (poem meter, timeline, character map) by result", "{check}"],
  quizzes: ["adebietlab.quiz.completed", "Quizzes finished", "{quiz}"],
  requestErrors: ["adebietlab.request.errors", "Uncaught server errors by route", "{error}"],
} as const;

const HISTOGRAMS = {
  aiProviderDuration: ["adebietlab.ai.provider.duration", "AI provider call duration", "s", [0.25, 0.5, 1, 2, 4, 8, 15, 30, 60]],
  quizScore: ["adebietlab.quiz.score", "Share of correct quiz answers", "1", [0.2, 0.4, 0.6, 0.8, 1]],
} as const;

type Counter = keyof typeof COUNTERS;
type Histogram = keyof typeof HISTOGRAMS;
type Instruments = { [K in Counter]: ReturnType<ReturnType<typeof metrics.getMeter>["createCounter"]> } & {
  [K in Histogram]: ReturnType<ReturnType<typeof metrics.getMeter>["createHistogram"]>;
};

// Created on first use, after instrumentation.ts has installed the SDK.
let made: Instruments | undefined;
function instruments(): Instruments {
  if (made) return made;
  const meter = metrics.getMeter("adebietlab");
  const out = {} as Record<string, unknown>;
  for (const [k, [name, description, unit]] of Object.entries(COUNTERS)) out[k] = meter.createCounter(name, { description, unit });
  for (const [k, [name, description, unit, boundaries]] of Object.entries(HISTOGRAMS))
    out[k] = meter.createHistogram(name, { description, unit, advice: { explicitBucketBoundaries: [...boundaries] } });
  return (made = out as Instruments);
}

/** Adds to a counter (default 1) or records a histogram value. */
export function record(name: Counter, attrs: Attributes, value?: number): void;
export function record(name: Histogram, attrs: Attributes, value: number): void;
export function record(name: Counter | Histogram, attrs: Attributes, value = 1) {
  try {
    const i = instruments()[name];
    const a = { ...attrs, env: ENV };
    if ("add" in i) i.add(value, a);
    else i.record(value, a);
  } catch {
    // telemetry must never break a request
  }
}

const SEVERITY = { info: SeverityNumber.INFO, warn: SeverityNumber.WARN, error: SeverityNumber.ERROR } as const;

/** One structured log line: to stdout (container logs) and to OpenTelemetry (joined to the active trace). */
export function log(level: keyof typeof SEVERITY, message: string, attrs: Attributes = {}) {
  const line = JSON.stringify({ level, message, env: ENV, ...attrs });
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.log(line);
  try {
    logs.getLogger("adebietlab").emit({ severityNumber: SEVERITY[level], severityText: level.toUpperCase(), body: message, attributes: { ...attrs, env: ENV } });
  } catch {
    // ignore
  }
}
