# On-call runbook

One section per Grafana alert rule (`observability/grafana/provisioning/alerting/adebietlab.yaml`). The section heading is the rule uid: alerts link here (`runbook_url`) and the AI on-call agent reads the section with its `read_runbook` tool.

Dashboards: Grafana → ӘдебиетLab → *ӘдебиетLab — application* (local: http://localhost:3001). Environments: `development` (main) and `production` (the `production` branch / `:prod` image).

## app-down

**Means:** the collector's HTTP check of `/api/health` has not returned 2xx for 1 minute. Students and teachers cannot use the site.

**Check:**
1. `curl -s <APP_URL>/api/health` — `{"ok":false,"db":"down"}` means the app runs but PostgreSQL is unreachable; no answer means the app is down.
2. Logs: `{service_name="adebietlab"} |~ "Health check|ECONNREFUSED|CONNECTION"`.
3. Containers: `docker compose ps` (local / VM), Render/Railway dashboard.

**Fix:** start the database (`docker compose start db`) or the app (`docker compose up -d app`). If it started right after a promotion, roll back: Actions → *Promote to production* → `version` = the previous production commit.

## http-error-rate

**Means:** over 5% of server requests (SERVER spans) ended with an error status for 2 minutes.

**Check:** dashboard panel *Server errors* and *p95 latency by route*: which `http_route`? Open a failing trace from *Recent traces*; logs of the same trace id show the exception (`onRequestError` writes one log line per uncaught error).

**Fix:** a single route → fix forward or roll back the last promotion. All routes → usually the database (see app-down).

## ai-provider-errors

**Means:** over 20% of calls to the AI provider failed for 2 minutes. The `outcome` label says why.

**Check:** `sum by (outcome, model) (increase(adebietlab_ai_provider_calls_total[15m]))`.
- `rate_limited` — the free Gemini quota (per minute or per day). Students see a Kazakh message; the site works without AI.
- `auth_error` — `AI_API_KEY` is wrong or revoked.
- `network_error` / `http_error` — provider outage.

**Fix:** rate limits: wait, or switch `AI_MODEL` to Flash-Lite / `AI_PROVIDER=groq`. Auth: rotate the key in the environment's secrets. Outage: set `AI_MOCK=true` temporarily (rule-based answers).

## login-failures-spike

**Means:** more than 20 failed sign-ins in 5 minutes and three times the same window an hour earlier — a change, not a level. Most often someone is guessing 4-digit PINs.

**Check:** `sum by (role, result) (increase(adebietlab_logins_total[15m]))`; logs `|= "Sign-in"`. `locked` results show the limiter (5 per account, 30 per IP per 15 min) is working.

**Fix:** nothing if `locked` dominates. If many accounts are hit, tell the teacher to change those students' PINs; consider lowering `PER_IP` in `src/lib/limit.ts`.

## ai-latency-change

**Means:** p95 duration of AI provider calls is over 3 s and twice the same 15 minutes yesterday.

**Check:** dashboard *AI provider latency*; the `model` label; provider status page.

**Fix:** usually the provider. Switch to a faster model (`AI_MODEL=gemini-flash-lite-latest`) if it lasts; teachers' task generation is the slowest call.

## activity-drop

**Means:** successful sign-ins in the last hour are below 30% of the same hour a week ago (when that hour had at least 20). Lessons repeat weekly, so this often means students cannot get in, not that they stopped coming.

**Check:** failed sign-ins (`login-failures-spike`), app health, the dashboard's *Sign-ins per minute by result*. Holidays and exam weeks are false positives.

**Fix:** if sign-ins fail with `unknown_class`, a class code may have changed; otherwise follow app-down.
