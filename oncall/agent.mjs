#!/usr/bin/env node
// AI on-call responder for ӘдебиетLab alerts. No dependencies (Node 22).
//
//   node oncall/agent.mjs serve           HTTP: POST /alert (Grafana webhook), GET /incidents, GET /healthz
//   node oncall/agent.mjs handle a.json   one alert payload, then exit (GitHub Actions: .github/workflows/oncall.yml)
//
// For every firing alert the agent investigates with tools (health, PromQL, LogQL, runbook, recent
// changes), then files an incident report: a GitHub issue labelled `incident` when GITHUB_TOKEN is
// set, always the log and GET /incidents. It may *request* a production rollback; a human still
// approves it in the GitHub `production` environment. When the alert resolves, the issue is closed.
//
// Environment: AI_PROVIDER, AI_API_KEY, AI_MODEL, AI_BASE_URL, AI_MOCK (same as the app; no key or
// AI_MOCK=true → rule-based triage), PROMETHEUS_URL, PROMETHEUS_AUTH, LOKI_URL, LOKI_AUTH,
// APP_URLS ("development=http://app:3000,production=https://…"), GITHUB_REPOSITORY, GITHUB_TOKEN,
// ONCALL_ALLOW_ROLLBACK=true, ONCALL_RUNBOOK (path), PORT.
import http from "node:http";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

const env = (k, d = "") => process.env[k]?.trim() || d;
const BASE_URLS = { gemini: "https://generativelanguage.googleapis.com/v1beta/openai", groq: "https://api.groq.com/openai/v1" };
const DEFAULT_MODEL = { gemini: "gemini-flash-lite-latest", groq: "llama-3.3-70b-versatile" };
const MAX_STEPS = 10;

export function config() {
  const provider = env("AI_PROVIDER", "gemini").toLowerCase();
  return {
    ai: {
      mock: env("AI_MOCK") === "true" || !env("AI_API_KEY"),
      key: env("AI_API_KEY"),
      baseUrl: env("AI_BASE_URL", BASE_URLS[provider] ?? "").replace(/\/+$/, ""),
      model: env("AI_MODEL", DEFAULT_MODEL[provider] ?? ""),
    },
    prometheus: { url: env("PROMETHEUS_URL").replace(/\/+$/, ""), auth: env("PROMETHEUS_AUTH") },
    loki: { url: env("LOKI_URL").replace(/\/+$/, ""), auth: env("LOKI_AUTH") },
    apps: Object.fromEntries(env("APP_URLS").split(",").filter(Boolean).map((p) => p.split("=").map((s) => s.trim()))),
    repo: env("GITHUB_REPOSITORY", "sssakee/adebietlab"),
    token: env("GITHUB_TOKEN"),
    allowRollback: env("ONCALL_ALLOW_ROLLBACK") === "true",
    runbook: env("ONCALL_RUNBOOK", new URL("../docs/runbook.md", import.meta.url).pathname),
  };
}

const SYSTEM = `You are the on-call SRE for ӘдебиетLab, a Next.js + PostgreSQL web app for Kazakh literature lessons
(students sign in with a class code + PIN; teachers generate tasks with an AI provider). An alert has fired.
Investigate with the tools before concluding: check app health, query the metrics behind the alert, read
recent warning/error logs, read the runbook section for this alert and look at recent changes (deploys).
Rules: base every claim on tool output and quote the numbers you saw; never invent data. You may call
request_rollback only for the production environment and only when the evidence ties the alert to the most
recent promotion; a human approves it. Finish by calling file_incident_report exactly once.
Useful metrics: httpcheck_status{http_status_class="2xx"}, adebietlab_logins_total{role,result},
adebietlab_ai_provider_calls_total{model,outcome}, adebietlab_ai_provider_duration_seconds_bucket,
adebietlab_ai_requests_total{feature}, adebietlab_request_errors_total{route},
traces_span_metrics_calls_total{service_name="adebietlab",span_kind="SPAN_KIND_SERVER",status_code,http_route}.
Logs: LogQL on {service_name="adebietlab"}.`;

export const TOOLS = [
  tool("get_app_health", "GET /api/health of an environment: ok, database status and deployed commit.", {
    environment: { type: "string", description: "development or production" },
  }),
  tool("query_metrics", "Run an instant PromQL query; returns up to 20 series with their current value.", {
    promql: { type: "string" },
  }, ["promql"]),
  tool("query_logs", "Run a LogQL query over the last N minutes; returns up to 30 newest lines.", {
    logql: { type: "string" },
    minutes: { type: "integer", description: "look-back window, default 15" },
  }, ["logql"]),
  tool("read_runbook", "The runbook section for an alert (what it means, how to check, how to fix).", {
    alert_uid: { type: "string", description: "rule uid, e.g. app-down" },
  }, ["alert_uid"]),
  tool("recent_changes", "Latest commits on main (development) and on the production branch, with deploy runs.", {}),
  tool("request_rollback", "Ask to roll production back to an earlier commit (runs the promote workflow; a human approves).", {
    to_sha: { type: "string" },
    reason: { type: "string" },
  }, ["to_sha", "reason"]),
  tool("file_incident_report", "Final step: the incident report.", {
    title: { type: "string" },
    severity: { type: "string", enum: ["critical", "warning", "info"] },
    summary: { type: "string", description: "what is happening, for whom, since when" },
    likely_cause: { type: "string" },
    evidence: { type: "array", items: { type: "string" } },
    actions_taken: { type: "array", items: { type: "string" } },
    next_steps: { type: "array", items: { type: "string" } },
  }, ["title", "severity", "summary", "likely_cause", "evidence", "next_steps"]),
];

function tool(name, description, properties, required = []) {
  return { type: "function", function: { name, description, parameters: { type: "object", properties, required } } };
}

// ---------- tools ----------

async function getJson(url, init = {}) {
  const res = await fetch(url, { ...init, signal: AbortSignal.timeout(15_000) });
  const text = await res.text();
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    body = text.slice(0, 500);
  }
  if (!res.ok) throw new Error(`${res.status} ${typeof body === "string" ? body : JSON.stringify(body).slice(0, 300)}`);
  return body;
}

const auth = (a) => (a ? { Authorization: a } : {});

export function makeTools(cfg, alert) {
  return {
    async get_app_health({ environment }) {
      const name = environment || alert.env || Object.keys(cfg.apps)[0];
      const url = cfg.apps[name];
      if (!url) return { error: `no URL configured for environment "${name}"`, known: Object.keys(cfg.apps) };
      try {
        const res = await fetch(`${url}/api/health`, { signal: AbortSignal.timeout(12_000) });
        return { environment: name, status: res.status, body: await res.text().then((t) => t.slice(0, 300)) };
      } catch (e) {
        return { environment: name, error: `unreachable: ${e.message}` };
      }
    },
    async query_metrics({ promql }) {
      if (!cfg.prometheus.url) return { error: "PROMETHEUS_URL is not configured" };
      const r = await getJson(`${cfg.prometheus.url}/api/v1/query?query=${encodeURIComponent(promql)}`, { headers: auth(cfg.prometheus.auth) });
      const series = (r.data?.result ?? []).slice(0, 20).map((s) => ({ labels: s.metric, value: s.value?.[1] }));
      return { promql, series, note: series.length ? undefined : "no data" };
    },
    async query_logs({ logql, minutes = 15 }) {
      if (!cfg.loki.url) return { error: "LOKI_URL is not configured" };
      const end = Date.now() * 1e6;
      const start = end - minutes * 60e9;
      const q = `${cfg.loki.url}/loki/api/v1/query_range?query=${encodeURIComponent(logql)}&start=${start}&end=${end}&limit=30&direction=backward`;
      const r = await getJson(q, { headers: auth(cfg.loki.auth) });
      const lines = (r.data?.result ?? [])
        .flatMap((s) => s.values.map(([t, line]) => ({ t: Number(t), line, level: s.stream?.severity_text ?? s.stream?.detected_level })))
        .sort((a, b) => b.t - a.t)
        .slice(0, 30)
        .map((l) => `${new Date(l.t / 1e6).toISOString()} ${l.level ?? ""} ${l.line}`.slice(0, 400));
      return { logql, lines, note: lines.length ? undefined : "no matching lines" };
    },
    async read_runbook({ alert_uid }) {
      const text = await readFile(cfg.runbook, "utf8").catch(() => "");
      const m = text.split(/^## /m).find((s) => s.startsWith(`${alert_uid}\n`) || s.startsWith(`${alert_uid} `));
      return m ? { section: `## ${m}`.slice(0, 3000) } : { error: `no runbook section "${alert_uid}"` };
    },
    async recent_changes() {
      const gh = (path) => getJson(`https://api.github.com/repos/${cfg.repo}/${path}`, { headers: { Accept: "application/vnd.github+json", ...auth(cfg.token && `Bearer ${cfg.token}`) } });
      const commits = async (branch) =>
        (await gh(`commits?sha=${branch}&per_page=5`).catch(() => [])).map?.((c) => ({ sha: c.sha.slice(0, 7), date: c.commit.author.date, message: c.commit.message.split("\n")[0] })) ?? [];
      const runs = await gh("actions/runs?per_page=6").catch(() => ({ workflow_runs: [] }));
      return {
        main: await commits("main"),
        production: await commits("production"),
        recent_runs: runs.workflow_runs?.map((r) => ({ workflow: r.name, sha: r.head_sha.slice(0, 7), branch: r.head_branch, conclusion: r.conclusion, at: r.created_at })) ?? [],
      };
    },
    async request_rollback({ to_sha, reason }) {
      if (!cfg.allowRollback || !cfg.token) return { done: false, note: "Rollback requests are disabled here (ONCALL_ALLOW_ROLLBACK / GITHUB_TOKEN). Recommend it in the report instead." };
      await getJson(`https://api.github.com/repos/${cfg.repo}/actions/workflows/promote.yml/dispatches`, {
        method: "POST",
        headers: { Accept: "application/vnd.github+json", Authorization: `Bearer ${cfg.token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ ref: "main", inputs: { version: to_sha, reason: `AI on-call rollback: ${reason}`.slice(0, 200) } }),
      }).catch((e) => {
        throw new Error(`dispatch failed: ${e.message}`);
      });
      return { done: true, note: `Promote workflow started for ${to_sha}; it waits for a human to approve the production environment.` };
    },
  };
}

// ---------- the agent loop ----------

async function chat(cfg, messages) {
  const res = await fetch(`${cfg.ai.baseUrl}/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${cfg.ai.key}` },
    body: JSON.stringify({ model: cfg.ai.model, messages, tools: TOOLS, tool_choice: "auto", temperature: 0.2 }),
    signal: AbortSignal.timeout(60_000),
  });
  if (!res.ok) throw new Error(`AI ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const msg = (await res.json()).choices?.[0]?.message;
  if (!msg) throw new Error("AI returned no message");
  return msg;
}

/** Rule-based stand-in for the model: the same investigation, in a fixed order. */
export function mockStep(alert, steps) {
  const call = (name, args) => ({ role: "assistant", content: null, tool_calls: [{ id: `m${steps.length}`, type: "function", function: { name, arguments: JSON.stringify(args) } }] });
  const plan = [
    () => call("get_app_health", { environment: alert.env }),
    () => call("query_metrics", { promql: alert.query || 'min(httpcheck_status{http_status_class="2xx"})' }),
    () => call("query_logs", { logql: '{service_name="adebietlab"} |~ "(?i)error|warn|fail"', minutes: 15 }),
    () => call("read_runbook", { alert_uid: alert.uid }),
    () => call("recent_changes", {}),
  ];
  if (steps.length < plan.length) return plan[steps.length]();
  return call("file_incident_report", ruleReport(alert, steps));
}

function ruleReport(alert, steps) {
  const get = (name) => steps.find((s) => s.tool === name)?.result ?? {};
  const health = get("get_app_health");
  const logs = get("query_logs").lines ?? [];
  const errors = logs.filter((l) => /error/i.test(l));
  const changes = get("recent_changes").main?.[0];
  const down = health.error || (health.status && health.status !== 200);
  return {
    title: alert.title,
    severity: alert.severity,
    summary: `${alert.title} (${alert.env ?? "unknown env"}) since ${alert.startsAt}. ${alert.summary ?? ""}`.trim(),
    likely_cause: down
      ? /database|db/i.test(JSON.stringify(health) + errors.join(" "))
        ? "The app answers but its database is unreachable (health reports db down / connection errors in the logs)."
        : "The app itself is not answering its health check."
      : errors.length
        ? `The app is up; the logs show ${errors.length} recent error line(s), first: ${errors[0].slice(0, 160)}`
        : "The app is up and no errors were logged; the metric moved without a visible failure — check the dashboard.",
    evidence: [
      `Health: ${JSON.stringify(health).slice(0, 200)}`,
      `Metric: ${JSON.stringify(get("query_metrics").series ?? get("query_metrics")).slice(0, 200)}`,
      `Logs: ${errors.length} error line(s) of ${logs.length} in 15 min`,
      changes ? `Latest change on main: ${changes.sha} ${changes.message}` : "Recent changes: unavailable",
    ],
    actions_taken: ["Rule-based triage (no AI key configured)"],
    next_steps: down
      ? ["Check the db container/service and restart it", "Confirm /api/health returns 200", "If a deploy preceded it, roll back with the Promote workflow"]
      : ["Open the ӘдебиетLab dashboard and compare with the previous hour", "Follow the runbook section for this alert"],
  };
}

export async function investigate(cfg, alert, tools = makeTools(cfg, alert)) {
  const steps = [];
  const messages = [{ role: "system", content: SYSTEM }, { role: "user", content: `Alert:\n${JSON.stringify(alert, null, 2)}` }];
  let mode = cfg.ai.mock ? "rule-based" : `AI (${cfg.ai.model})`;
  for (let i = 0; i < MAX_STEPS; i++) {
    let msg;
    if (mode.startsWith("AI")) {
      try {
        msg = await chat(cfg, messages);
      } catch (e) {
        console.error(`[oncall] AI unavailable, switching to rule-based triage: ${e.message}`);
        mode = "rule-based (AI unavailable)";
      }
    }
    msg ??= mockStep(alert, steps);
    const calls = msg.tool_calls ?? [];
    if (!calls.length) {
      // the model answered in prose: ask once more for the structured report
      messages.push({ role: "assistant", content: msg.content ?? "" }, { role: "user", content: "Now call file_incident_report." });
      continue;
    }
    messages.push({ role: "assistant", content: msg.content ?? null, tool_calls: calls });
    for (const c of calls) {
      let args = {};
      try {
        args = JSON.parse(c.function.arguments || "{}");
      } catch {
        // keep {}
      }
      if (c.function.name === "file_incident_report") return { report: args, steps, mode };
      let result;
      try {
        result = tools[c.function.name] ? await tools[c.function.name](args) : { error: `unknown tool ${c.function.name}` };
      } catch (e) {
        result = { error: e.message };
      }
      steps.push({ tool: c.function.name, args, result });
      console.log(`[oncall] ${alert.uid} · ${c.function.name} ${JSON.stringify(args).slice(0, 160)}`);
      messages.push({ role: "tool", tool_call_id: c.id, content: JSON.stringify(result).slice(0, 6000) });
    }
  }
  return { report: ruleReport(alert, steps), steps, mode: `${mode}, step limit reached` };
}

// ---------- incidents ----------

/** Grafana webhook → one entry per alert. */
export function parseAlerts(payload) {
  return (payload.alerts ?? []).map((a) => ({
    status: a.status,
    // Grafana links each alert to its rule: …/alerting/grafana/<rule uid>/view
    uid: a.generatorURL?.match(/\/alerting\/grafana\/([^/]+)\/view/)?.[1] ?? a.labels?.alertname,
    title: a.labels?.alertname,
    severity: a.labels?.severity ?? "warning",
    env: a.labels?.env ?? a.labels?.deployment_environment_name,
    summary: a.annotations?.summary,
    description: a.annotations?.description,
    runbook: a.annotations?.runbook_url,
    values: a.values,
    startsAt: a.startsAt,
    fingerprint: a.fingerprint,
    query: a.annotations?.query,
  }));
}

export const incidents = [];

function markdown(inc) {
  const r = inc.report;
  const list = (xs) => (xs?.length ? xs.map((x) => `- ${x}`).join("\n") : "- —");
  return `**Alert:** ${inc.alert.title} · **Severity:** ${r.severity ?? inc.alert.severity} · **Environment:** ${inc.alert.env ?? "—"} · **Started:** ${inc.alert.startsAt}
${inc.alert.runbook ? `**Runbook:** ${inc.alert.runbook}\n` : ""}
## Summary
${r.summary}

## Likely cause
${r.likely_cause}

## Evidence
${list(r.evidence)}

## Actions taken by the agent
${list(r.actions_taken)}

## Recommended next steps
${list(r.next_steps)}

<details><summary>Investigation log (${inc.steps.length} tool calls)</summary>

${inc.steps.map((s, i) => `${i + 1}. \`${s.tool}\` ${JSON.stringify(s.args)}\n\n   \`\`\`\n   ${JSON.stringify(s.result).slice(0, 700)}\n   \`\`\``).join("\n")}
</details>

_Filed by the AI on-call agent · ${inc.mode}._`;
}

async function github(cfg, path, method = "GET", body) {
  return getJson(`https://api.github.com/repos/${cfg.repo}/${path}`, {
    method,
    headers: { Accept: "application/vnd.github+json", Authorization: `Bearer ${cfg.token}`, "Content-Type": "application/json" },
    body: body && JSON.stringify(body),
  });
}

async function openIssue(cfg, title) {
  const open = await github(cfg, "issues?state=open&labels=incident&per_page=50");
  return open.find((i) => i.title === title);
}

export async function handlePayload(cfg, payload) {
  const out = [];
  for (const alert of parseAlerts(payload)) {
    const title = `[incident] ${alert.title}${alert.env ? ` (${alert.env})` : ""}`;
    const current = incidents.find((i) => i.title === title && i.status === "firing");
    if (alert.status === "resolved") {
      if (current) Object.assign(current, { status: "resolved", resolvedAt: new Date().toISOString() });
      console.log(`[oncall] resolved: ${title}`);
      if (cfg.token) {
        const issue = await openIssue(cfg, title).catch(() => undefined);
        if (issue) {
          await github(cfg, `issues/${issue.number}/comments`, "POST", { body: `✅ Alert resolved at ${new Date().toISOString()}. Closing.` });
          await github(cfg, `issues/${issue.number}`, "PATCH", { state: "closed", state_reason: "completed" });
        }
      }
      out.push({ title, status: "resolved" });
      continue;
    }
    if (current) {
      console.log(`[oncall] still firing, already investigated: ${title}`);
      continue;
    }
    const inc = { id: incidents.length + 1, title, status: "firing", alert, startedAt: new Date().toISOString() };
    incidents.push(inc);
    Object.assign(inc, await investigate(cfg, alert));
    inc.markdown = markdown(inc);
    console.log(`[oncall] report for ${title}:\n${inc.markdown}`);
    if (cfg.token) {
      try {
        const existing = await openIssue(cfg, title);
        if (existing) inc.issue = (await github(cfg, `issues/${existing.number}/comments`, "POST", { body: inc.markdown })).html_url;
        else inc.issue = (await github(cfg, "issues", "POST", { title, body: inc.markdown, labels: ["incident", `severity:${inc.report.severity ?? alert.severity}`] })).html_url;
      } catch (e) {
        console.error(`[oncall] could not file the GitHub issue: ${e.message}`);
      }
    }
    out.push({ title, status: "firing", issue: inc.issue, steps: inc.steps.length, mode: inc.mode });
  }
  return out;
}

// ---------- entry points ----------

function serve(cfg) {
  const port = Number(env("PORT", "8080"));
  http
    .createServer(async (req, res) => {
      const send = (code, body) => res.writeHead(code, { "Content-Type": "application/json" }).end(JSON.stringify(body));
      if (req.method === "GET" && req.url === "/healthz") return send(200, { ok: true, ai: cfg.ai.mock ? "rule-based" : cfg.ai.model });
      if (req.method === "GET" && req.url === "/incidents") return send(200, incidents.map((i) => ({ ...i, markdown: undefined })));
      if (req.method === "POST" && req.url === "/alert") {
        let raw = "";
        for await (const chunk of req) raw += chunk;
        let payload;
        try {
          payload = JSON.parse(raw);
        } catch {
          return send(400, { error: "invalid JSON" });
        }
        send(202, { accepted: (payload.alerts ?? []).length });
        // Answer Grafana at once; investigate in the background, one payload at a time.
        queue = queue.then(() => handlePayload(cfg, payload)).catch((e) => console.error("[oncall]", e));
        return;
      }
      send(404, { error: "not found" });
    })
    .listen(port, () => console.log(`[oncall] listening on :${port} · ${cfg.ai.mock ? "rule-based triage" : `AI ${cfg.ai.model}`}`));
}
let queue = Promise.resolve();

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const [cmd, file] = process.argv.slice(2);
  const cfg = config();
  if (cmd === "serve") serve(cfg);
  else if (cmd === "handle" && file) {
    const result = await handlePayload(cfg, JSON.parse(await readFile(file, "utf8")));
    console.log(JSON.stringify(result, null, 2));
  } else {
    console.error("usage: agent.mjs serve | agent.mjs handle <payload.json>");
    process.exit(2);
  }
}
