# ӘдебиетLab — one image: Next.js server + its static frontend (/_next/static, /public).
# Stage 1 installs, stage 2 builds, stage 3 is the small runtime (no dev dependencies, no sources).

FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM node:22-alpine AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1 NEXT_OUTPUT=standalone
RUN npm run build
# Start-up scripts (wait for DB, seed if empty) bundled with their dependencies: no tsx at runtime.
RUN npx esbuild scripts/db-init.ts scripts/seed.ts --bundle --platform=node --format=esm --target=node22 \
      --outdir=docker --out-extension:.js=.mjs \
      --banner:js="import{createRequire}from'node:module';const require=createRequire(import.meta.url);"

FROM node:22-alpine AS runtime
WORKDIR /app
ARG GIT_SHA=dev
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0 GIT_SHA=$GIT_SHA
RUN addgroup -S app && adduser -S app -G app
# The standalone server, then the static frontend it serves.
COPY --from=build --chown=app:app /app/.next/standalone ./
COPY --from=build --chown=app:app /app/.next/static ./.next/static
COPY --from=build --chown=app:app /app/public ./public
COPY --from=build --chown=app:app /app/docker ./docker
COPY --from=build --chown=app:app /app/db/schema.sql ./db/schema.sql
USER app
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=5s --start-period=30s --retries=5 \
  CMD wget -qO- http://127.0.0.1:3000/api/health || exit 1
CMD ["sh", "-c", "node docker/db-init.mjs && exec node server.js"]
