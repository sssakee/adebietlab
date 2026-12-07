// node --test oncall/ — the on-call agent without network: Grafana payload parsing and a full
// rule-based investigation with stubbed tools.
import { test } from "node:test";
import assert from "node:assert/strict";
import { config, handlePayload, incidents, investigate, mockStep, parseAlerts, TOOLS } from "./agent.mjs";

const PAYLOAD = {
  status: "firing",
  alerts: [
    {
      status: "firing",
      labels: { alertname: "App health check failing", severity: "critical", service: "adebietlab", grafana_folder: "ӘдебиетLab alerts" },
      annotations: { summary: "ӘдебиетLab /api/health is not answering 2xx", query: 'min(httpcheck_status{http_status_class="2xx"})' },
      startsAt: "2026-12-08T10:00:00Z",
      generatorURL: "http://grafana:3000/alerting/grafana/app-down/view?orgId=1",
      fingerprint: "abc",
    },
  ],
};

const offline = () => ({ ...config(), ai: { mock: true }, prometheus: {}, loki: {}, apps: {}, token: "" });

test("parses a Grafana webhook into alerts with the rule uid and its query", () => {
  const [a] = parseAlerts(PAYLOAD);
  assert.equal(a.uid, "app-down");
  assert.equal(a.severity, "critical");
  assert.match(a.query, /httpcheck_status/);
});

test("rule-based investigation calls every tool, then files a report", async () => {
  const [alert] = parseAlerts(PAYLOAD);
  const calls = [];
  const stub = new Proxy({}, { get: (_, name) => async (args) => (calls.push(name), name === "get_app_health" ? { status: 503, body: '{"ok":false,"db":"down"}' } : { lines: ["2026-12-08 ERROR Health check: database unreachable"] }) });
  const { report, steps, mode } = await investigate(offline(), alert, stub);
  assert.deepEqual(calls, ["get_app_health", "query_metrics", "query_logs", "read_runbook", "recent_changes"]);
  assert.equal(steps.length, 5);
  assert.equal(mode, "rule-based");
  assert.match(report.likely_cause, /database/);
  assert.ok(report.next_steps.length > 0);
});

test("only declared tools are planned, and the plan ends with the report", () => {
  const names = new Set(TOOLS.map((t) => t.function.name));
  const steps = [];
  for (let i = 0; i < 6; i++) {
    const call = mockStep({ uid: "app-down", title: "x" }, steps).tool_calls[0].function;
    assert.ok(names.has(call.name), call.name);
    steps.push({ tool: call.name, args: {}, result: {} });
  }
  assert.equal(steps.at(-1).tool, "file_incident_report");
});

test("a firing alert opens one incident; the resolved notification closes it", async () => {
  const cfg = offline();
  await handlePayload(cfg, PAYLOAD);
  await handlePayload(cfg, PAYLOAD); // repeat notification: no second investigation
  assert.equal(incidents.filter((i) => i.alert.uid === "app-down").length, 1);
  await handlePayload(cfg, { ...PAYLOAD, status: "resolved", alerts: [{ ...PAYLOAD.alerts[0], status: "resolved" }] });
  assert.equal(incidents[0].status, "resolved");
  assert.match(incidents[0].markdown, /Investigation log \(5 tool calls\)/);
});
