# Environments, promotion and observability

## Development and production

| | development | production |
| --- | --- | --- |
| Code | `main` | the `production` branch (moved only by the promote workflow) |
| Image | `ghcr.io/sssakee/adebietlab:dev` | `ghcr.io/sssakee/adebietlab:prod` — the same image, retagged, never rebuilt |
| Deployed by | `ci.yml` after every green push to main | `promote.yml`, started by hand |
| GitHub environment | `development` | `production` (add required reviewers → approval gate) |
| `APP_ENV` / OTel `deployment.environment.name` | `development` | `production` |
| Data | its own database (Compose volume / its own VM / Vercel Preview `DATABASE_URL`) | its own database |
| Secrets & URLs | Settings → Environments → development | Settings → Environments → production |

Each environment keeps its own secrets and variables in its GitHub environment (`APP_URL`, `RENDER_DEPLOY_HOOK_URL`, `RAILWAY_TOKEN`, `AWS_ROLE_ARN`, `GCP_*`). The same variable name means "this environment's" value, so one deploy workflow (`.github/workflows/deploy.yml`) serves both. The VM templates take the environment as a parameter: `aws cloudformation deploy --stack-name adebietlab-development … --parameter-overrides Environment=development`, `terraform … -var environment=development`.

Local development is `docker compose up` (development, demo data, `AI_MOCK=true`).

### One-time settings (repository owner)

1. **Settings → Environments → production → Required reviewers**: add yourself. From then on every promotion stops at "Review deployments" until someone approves.
2. **Vercel → Project → Settings → Git → Production Branch**: `production`. Then `main` builds Preview deployments (development) and only a promotion updates https://adebietlab.vercel.app. In Vercel → Settings → Environment Variables, give *Preview* its own `DATABASE_URL` (a second free Supabase project), so development never touches production data.
3. **GitHub → Packages → adebietlab → Package settings → Change visibility → Public** (or give the VMs a `read:packages` token), so the VMs can pull `:dev` / `:prod`.

## Promote to production (manual trigger)

Actions → **Promote to production** → Run workflow.

- `version` empty → the newest commit on `main` whose CI/CD passed (what development runs now).
- `version` = an older green commit → **rollback**.
- The `verify` job refuses a commit without a green CI/CD run on main, checks the image exists, and writes the change list into the run summary.
- The `production` job (approval gate) retags the image `:prod`, moves the `production` branch, calls the production Render/Railway/AWS/GCP targets that are configured, and waits until `APP_URL/api/health` reports the promoted commit. GitHub records it under *Deployments → production*.

## OpenTelemetry

`src/instrumentation.ts` starts the OpenTelemetry Node SDK (`src/instrumentation.node.ts`) when `OTEL_EXPORTER_OTLP_ENDPOINT` is set; without it (Vercel today) nothing changes. Configuration is the standard `OTEL_*` environment.

| Signal | Source | Local backend |
| --- | --- | --- |
| Traces | Next.js's own spans (every request, render, route handler, fetch) | Tempo |
| Metrics | `src/lib/telemetry.ts` (`record(…)`), plus RED metrics derived from spans (`spanmetrics`) and a health probe (`httpcheck`) in the collector | Prometheus |
| Logs | `log(…)` in `src/lib/telemetry.ts` (stdout + OTLP, with the trace id), and every uncaught server error (`onRequestError`) | Loki |

Local stack:

```bash
docker compose -f docker-compose.yml -f docker-compose.observability.yml up --build
# app http://localhost:3000 · Grafana http://localhost:3001 (admin/admin) · Prometheus :9090 · on-call agent :8080/incidents
```

`app → OTLP → otel-collector → Prometheus · Tempo · Loki → Grafana → alert webhook → oncall`

For a deployed environment, point the app (VM `.env`, or the host's settings) at any OTLP backend, e.g. Grafana Cloud's free tier: `OTEL_EXPORTER_OTLP_ENDPOINT=https://otlp-gateway-<region>.grafana.net/otlp`, `OTEL_EXPORTER_OTLP_HEADERS=Authorization=Basic <base64 of instanceId:token>`. Import `observability/grafana/dashboards/adebietlab.json` and the rules from `observability/grafana/provisioning/alerting/adebietlab.yaml` there.

## Application metrics

Every metric carries `env` (development / production).

| Prometheus name | Labels | Why it matters |
| --- | --- | --- |
| `adebietlab_logins_total` | `role` (student/teacher), `result` (ok, new, wrong_secret, unknown_class, locked) | Can students get in? Spikes of failures = PIN guessing |
| `adebietlab_ai_requests_total` | `feature` (students: chat, interview, dictionary, creative_feedback, reading_plan; teachers: task_generator, grading_suggestion) | AI use against the daily free quota |
| `adebietlab_ai_tokens_total` | `direction` (input/output) | Cost / quota of the AI provider |
| `adebietlab_ai_provider_calls_total` | `model`, `outcome` (ok, rate_limited, auth_error, network_error, http_error) | Provider health |
| `adebietlab_ai_provider_duration_seconds` | `model`, `outcome` (histogram) | Provider latency |
| `adebietlab_chat_blocked_total` | `reason` (pii, rude) | Safety filter at work |
| `adebietlab_submissions_total` | `kind`, `has_open` | Learning activity: assignments handed in |
| `adebietlab_lab_checks_total` | `tool` (olen, char_map, zheli), `result` (correct/incorrect) | Learning activity; a sudden drop in "correct" hints at a broken reference answer |
| `adebietlab_quiz_completed_total`, `adebietlab_quiz_score` | `quiz` (daily/work) | Quiz use and average score |
| `adebietlab_request_errors_total` | `route`, `kind` | Uncaught server errors |
| `traces_span_metrics_calls_total`, `traces_span_metrics_duration_milliseconds` | `http_route`, `status_code` | Requests, errors, latency per route (from traces) |
| `httpcheck_status` | `http_status_class` | Is `/api/health` answering 2xx? |

Dashboard: **ӘдебиетLab — application** (`observability/grafana/dashboards/adebietlab.json`): overview stats, learning activity, AI, HTTP, logs and traces, with an environment selector.

## Alerts

Grafana alert rules (`observability/grafana/provisioning/alerting/adebietlab.yaml`), each with a runbook section in [runbook.md](runbook.md):

| Rule | Fires when | Kind |
| --- | --- | --- |
| `app-down` | `/api/health` not 2xx for 1 min | level |
| `http-error-rate` | > 5% server errors for 2 min | level |
| `ai-provider-errors` | > 20% failed AI calls for 2 min | level |
| `login-failures-spike` | failed sign-ins in 5 min > 20 and > 3× an hour earlier | **change** |
| `ai-latency-change` | AI p95 > 3 s and > 2× the same time yesterday | **change** |
| `activity-drop` | sign-ins < 30% of the same hour last week | **change** |

All of them notify the contact point **AI on-call agent** (webhook).

## AI on-call agent

`oncall/agent.mjs` (no dependencies). For each firing alert it runs an investigation loop with tools — `get_app_health`, `query_metrics` (PromQL), `query_logs` (LogQL), `read_runbook`, `recent_changes` (commits and workflow runs), `request_rollback` — and ends with `file_incident_report`. The model is the same OpenAI-compatible provider the app uses (`AI_PROVIDER`, `AI_API_KEY`, `AI_MODEL`, free Gemini by default); without a key it runs the same steps rule-based.

- **Local / CI**: the `oncall` service receives Grafana's webhook; `GET http://localhost:8080/incidents` shows each incident with the full tool log.
- **GitHub**: with `GITHUB_TOKEN` it opens an issue labelled `incident` (one per alert, comments on repeats) and closes it when the alert resolves. The workflow **AI on-call** (`.github/workflows/oncall.yml`) runs the agent for a Grafana Cloud alert (`repository_dispatch` type `grafana-alert`) or a drill (`workflow_dispatch`).
- **Guardrails**: read-only tools; `request_rollback` only starts the promote workflow for production when `ONCALL_ALLOW_ROLLBACK=true`, and the `production` environment's reviewer still has to approve it.

CI proves the loop on every push: after the e2e tests it stops the database, waits for `app-down` to reach the agent, checks that the agent investigated (health, metrics, logs, runbook, changes) and filed a report, starts the database and waits for the resolved notification. The incident JSON and Grafana screenshots are in the run's artifact **test-and-observability-report**.
