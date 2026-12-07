#!/bin/sh
# Continuous deployment on the VM: every 2 minutes (systemd timer) fetch the compose config from main,
# pull ghcr.io/sssakee/adebietlab:$IMAGE_TAG (:dev after every green main, :prod after a promotion)
# and restart what changed.
set -eu
cd /opt/adebietlab
RAW=${RAW:-https://raw.githubusercontent.com/sssakee/adebietlab/main/deploy/vm}
set -a; . ./.env; set +a

for f in docker-compose.prod.yml Caddyfile; do
  curl -fsSL "$RAW/$f" -o "$f.new" && mv "$f.new" "$f"
done

IP=$(curl -fsS https://checkip.amazonaws.com)
DOMAIN=${DOMAIN_OVERRIDE:-$(echo "$IP" | tr . -).sslip.io}
export DOMAIN

if [ -n "${GHCR_TOKEN:-}" ]; then echo "$GHCR_TOKEN" | docker login ghcr.io -u "$GHCR_USER" --password-stdin >/dev/null; fi
docker compose -f docker-compose.prod.yml pull -q
docker compose -f docker-compose.prod.yml up -d --remove-orphans
docker image prune -f >/dev/null
