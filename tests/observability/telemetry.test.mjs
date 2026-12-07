// After the e2e run: the app's OpenTelemetry data reached every backend, and Grafana has the
// dashboard and alert rules.   COMPOSE_FILE=docker-compose.yml:docker-compose.observability.yml
import { test } from "node:test";
import assert from "node:assert/strict";

const PROM = process.env.PROMETHEUS_URL ?? "http://localhost:9090";
const LOKI = process.env.LOKI_URL ?? "http://localhost:3100";
const TEMPO = process.env.TEMPO_URL ?? "http://localhost:3200";
const GRAFANA = process.env.GRAFANA_URL ?? "http://localhost:3001";
const ADMIN = { Authorization: `Basic ${Buffer.from(`admin:${process.env.GRAFANA_ADMIN_PASSWORD ?? "admin"}`).toString("base64")}` };

const json = async (url, init) => {
  const r = await fetch(url, init);
  assert.ok(r.ok, `${url} → ${r.status} ${await r.clone().text()}`);
  return r.json();
};
/** Retries until check() returns a truthy value (telemetry is exported every few seconds). */
async function eventually(what, check, seconds = 90) {
  let last;
  for (let i = 0; i < seconds / 3; i++) {
    try {
      const v = await check();
      if (v) return v;
    } catch (e) {
      last = e;
    }
    await new Promise((r) => setTimeout(r, 3000));
  }
  assert.fail(`${what} did not show up${last ? `: ${last.message}` : ""}`);
}
const promql = async (q) => (await json(`${PROM}/api/v1/query?query=${encodeURIComponent(q)}`)).data.result;

test("application metrics are in Prometheus, labelled with the environment", async () => {
  const names = (await json(`${PROM}/api/v1/label/__name__/values`)).data;
  console.log("metrics:", names.filter((n) => /^(adebietlab|httpcheck|traces_span)/.test(n)).join(" "));
  for (const m of ["adebietlab_logins_total", "adebietlab_lab_checks_total", "adebietlab_submissions_total", "adebietlab_quiz_completed_total", "adebietlab_ai_requests_total", "adebietlab_chat_blocked_total"])
    await eventually(m, async () => (await promql(`sum(${m}{env="development"})`)).length > 0);
  const logins = await promql('sum by (role, result) (adebietlab_logins_total{env="development"})');
  const results = new Set(logins.map((s) => s.metric.result));
  for (const r of ["ok", "new", "wrong_secret", "locked", "unknown_class"]) assert.ok(results.has(r), `logins result=${r} missing: ${[...results]}`);
});

test("HTTP RED metrics from traces (spanmetrics) and the health probe", async () => {
  await eventually("spanmetrics", async () => (await promql('sum(traces_span_metrics_calls_total{service_name="adebietlab",span_kind="SPAN_KIND_SERVER"})')).length > 0);
  await eventually("httpcheck", async () => (await promql('max(httpcheck_status{http_status_class="2xx"})'))[0]?.value[1] === "1");
});

test("traces are in Tempo", async () => {
  await eventually("traces", async () => {
    const r = await json(`${TEMPO}/api/search?q=${encodeURIComponent('{resource.service.name="adebietlab"}')}&limit=5`);
    return r.traces?.length > 0;
  });
});

test("logs are in Loki, joined to traces", async () => {
  const end = Date.now() * 1e6;
  const q = `${LOKI}/loki/api/v1/query_range?query=${encodeURIComponent('{service_name="adebietlab"}')}&start=${end - 3600e9}&end=${end}&limit=50`;
  const streams = await eventually("logs", async () => {
    const r = await json(q);
    return r.data.result.length ? r.data.result : null;
  });
  const lines = streams.flatMap((s) => s.values.map((v) => v[1]));
  assert.ok(lines.some((l) => /Sign-in|Assignment submitted|Chat message blocked/.test(l)), `unexpected log lines: ${lines.slice(0, 5)}`);
});

test("Grafana has the datasources, the dashboard and the alert rules", async () => {
  const ds = await json(`${GRAFANA}/api/datasources`, { headers: ADMIN });
  assert.deepEqual(ds.map((d) => d.uid).sort(), ["loki", "prometheus", "tempo"]);
  const dash = await json(`${GRAFANA}/api/dashboards/uid/adebietlab-app`, { headers: ADMIN });
  assert.ok(dash.dashboard.panels.length >= 20);
  const rules = await json(`${GRAFANA}/api/v1/provisioning/alert-rules`, { headers: ADMIN });
  assert.deepEqual(rules.map((r) => r.uid).sort(), ["activity-drop", "ai-latency-change", "ai-provider-errors", "app-down", "http-error-rate", "login-failures-spike"]);
  // every rule evaluates without errors
  const state = await eventually("rule evaluation", async () => {
    const s = await json(`${GRAFANA}/api/prometheus/grafana/api/v1/rules`, { headers: ADMIN });
    const all = s.data.groups.flatMap((g) => g.rules);
    return all.length === 6 && all.every((r) => r.health === "ok" || r.health === "nodata") ? all : null;
  }, 60);
  console.log("rule states:", state.map((r) => `${r.name}=${r.state}/${r.health}`).join(", "));
});
