# Deployment

One Docker image (`Dockerfile`) holds the whole app: the Next.js server (backend: pages, server actions, `/api/*`) and the static frontend it serves (`/_next/static`, `/public`). PostgreSQL runs beside it. On first start the container waits for the database and loads the schema and demo data only if the database is empty (`scripts/db-init.ts`).

| Target | How | Config | Redeploy on each commit |
| --- | --- | --- | --- |
| Local / CI | Docker Compose: app + Postgres 16 | `docker-compose.yml` | — |
| Render | Docker web service + free Postgres (Blueprint) | `render.yaml` | CI calls the deploy hook after all tests pass |
| Railway | Dockerfile service + Postgres plugin | `railway.json` | CI runs `railway up` after all tests pass |
| Vercel | Native Next.js build (Vercel does not run containers) | `vercel.json` | Vercel Git integration; CI waits until `/api/health` shows the commit |
| AWS | CloudFormation: one t3.micro EC2 per environment + Docker Compose (Caddy HTTPS + app + Postgres) | `deploy/aws/` | CI tags the image `:dev` / `:prod` and applies stack `adebietlab-<environment>`; the VM pulls within 2 min; CI waits for the commit |
| Google Cloud | Terraform: one e2-micro VM per environment, same stack | `deploy/gcp/` | same as AWS, with `terraform apply -var environment=…` |

**Environments:** every green push to `main` deploys to **development**; **production** changes only through the manual *Promote to production* workflow. Each target's credentials live in the GitHub environment they belong to (Settings → Environments → development / production), under the same names as below. Details: [docs/observability.md](../docs/observability.md).

Every deploy job is skipped (with a notice) until its credentials are added, so CI stays green before the accounts exist.

## Local

```bash
docker compose up --build          # http://localhost:3000
# teacher demo@adebietlab.kz / demo1234 · class code LAB7QA · students Айару, Дана, Мирас (PIN 1234)
docker compose down -v             # stop and delete the database
```

Tests against the running stack:

```bash
npm ci && node --test tests/integration/*.test.mjs
cd e2e && npm install && npx playwright install chromium && npx playwright test
```

## Render (free)

1. render.com → New → **Blueprint** → this repository. It creates the `adebietlab` Docker web service and the `adebietlab-db` PostgreSQL, both on the **free** plan.
2. Service → Settings → **Deploy Hook** → copy the URL.
3. GitHub → Settings → Environments → (development or production): secret `RENDER_DEPLOY_HOOK_URL`, variable `APP_URL` (e.g. `https://adebietlab.onrender.com`).

Free limits: the service sleeps after 15 min without traffic (first request takes ~1 min); the free database expires after 30 days.

## Railway

Railway has no permanent free plan (a one-time trial credit); stay on the trial and delete the project afterwards.

1. railway.com → New Project → **Deploy from Docker Compose**: drag `docker-compose.yml` into the canvas (or: Empty project → + PostgreSQL, + Empty service named `adebietlab`). Do **not** connect the GitHub repo, so only tested commits are deployed.
2. Service variables: `DATABASE_URL=${{Postgres.DATABASE_URL}}`, `AUTH_SECRET=<openssl rand -hex 32>`, `AI_MOCK=true`. Settings → Networking → Generate Domain.
3. Account → Tokens → create a **project token**. GitHub environment: secret `RAILWAY_TOKEN`, variables `APP_URL`, and if needed `RAILWAY_SERVICE` / `RAILWAY_ENVIRONMENT` (Railway's own environments match ours by name).

## Vercel

The site already runs at https://adebietlab.vercel.app from the Vercel Git integration (Postgres on Supabase). Vercel runs Next.js natively, not Docker images, so the container is not used there. `NEXT_OUTPUT` is unset on Vercel, so its build is unchanged. CI's `verify-vercel` job waits until production reports the pushed commit at `/api/health` (variable `VERCEL_URL` overrides the address).

## AWS — CloudFormation, Free Tier only

What the stack creates (`deploy/aws/adebietlab-stack.yaml`): a security group (80/443 only), an instance role for SSM Session Manager (no SSH port), one **t3.micro** with a 20 GB gp3 disk and `CPUCredits: standard`, and, if you give an e-mail, a **$1/month budget alert**. No NAT gateway, load balancer, RDS or Elastic IP. The template only allows `t3.micro`/`t2.micro`, and the CI role is denied any other instance type.

Do not upgrade the account plan: the Free plan with its credits is enough. If AWS asks for a card when you sign up, that is AWS's identity check — enter it yourself.

```bash
# one time, in CloudShell (us-east-1), from a clone of the repo:
aws cloudformation deploy --stack-name adebietlab-github-oidc --template-file deploy/aws/github-oidc.yaml --capabilities CAPABILITY_NAMED_IAM
aws cloudformation describe-stacks --stack-name adebietlab-github-oidc --query "Stacks[0].Outputs[0].OutputValue" --output text
```

GitHub environment variables (development and/or production): `AWS_ROLE_ARN` (the output above), optional `AWS_REGION` (default `us-east-1`) and `ALERT_EMAIL`. The next deploy to that environment creates the stack `adebietlab-<environment>`; its output `Url` is `https://<ip-with-dashes>.sslip.io` with a Let's Encrypt certificate. The free tier covers one instance: run production on AWS and development on Google Cloud.

Manual deploy without CI: `aws cloudformation deploy --stack-name adebietlab-production --template-file deploy/aws/adebietlab-stack.yaml --capabilities CAPABILITY_NAMED_IAM --parameter-overrides Environment=production AlertEmail=you@example.com`

Clean up: `aws cloudformation delete-stack --stack-name adebietlab-production && aws cloudformation wait stack-delete-complete --stack-name adebietlab-production`

## Google Cloud — Terraform, Free Tier only

`deploy/gcp/main.tf` creates one **e2-micro** VM in `us-central1` with a 30 GB **pd-standard** disk and a firewall rule for 80/443 — the Always Free shape. Variables refuse other machine types and regions. The external IPv4 address is billed by Google at a few dollars a month, which the $300 trial credit covers; set `billing_account` to get a $1 budget alert. Never click "Upgrade" to a paid account.

```bash
# one time, in Cloud Shell:
sh deploy/gcp/bootstrap-ci.sh <project-id>     # state bucket + keyless GitHub access; prints 4 variables
```

GitHub environment variables: `GCP_PROJECT_ID`, `GCP_TF_STATE_BUCKET`, `GCP_SERVICE_ACCOUNT`, `GCP_WIF_PROVIDER`. The next deploy to that environment runs `terraform apply` with state prefix `adebietlab/<environment>`; output `url`.

Manual: `cd deploy/gcp && terraform init -backend-config="bucket=<bucket>" -backend-config="prefix=adebietlab/development" && terraform apply -var project_id=<id> -var environment=development` · clean up: `terraform destroy -var project_id=<id> -var environment=development`

## How the VMs stay current

`deploy/vm/bootstrap.sh` (first boot, `ENVIRONMENT=development|production`) installs Docker, adds 1 GB swap, writes `/opt/adebietlab/.env` with `APP_ENV`, `IMAGE_TAG` (`dev`/`prod`) and random `POSTGRES_PASSWORD` and `AUTH_SECRET`, and starts a systemd timer. Every 2 minutes `update.sh` fetches `deploy/vm/docker-compose.prod.yml` from main and pulls `ghcr.io/sssakee/adebietlab:<IMAGE_TAG>`: `:dev` moves after every green push to main, `:prod` only on promotion. Set `OTEL_EXPORTER_OTLP_ENDPOINT`/`_HEADERS` in `.env` to send telemetry to Grafana Cloud. The image package must be public (GitHub → Packages → adebietlab → Package settings → Change visibility), or put a `read:packages` token into `GHCR_USER`/`GHCR_TOKEN` in `.env` on the VM.

Real AI on a VM: `sudo nano /opt/adebietlab/.env` → `AI_MOCK=false`, `AI_API_KEY=…`; it is applied within 2 minutes.
