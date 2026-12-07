#!/bin/sh
# First boot of the VM (EC2 UserData / GCE startup-script). Idempotent: safe to run again.
# Installs Docker, writes random secrets once, installs a timer that keeps the app on the newest image.
set -eu
APP_DIR=/opt/adebietlab
RAW=${RAW:-https://raw.githubusercontent.com/sssakee/adebietlab/main/deploy/vm}

# 1 GB RAM: add swap so image pulls and Postgres never OOM.
if [ ! -f /swapfile ]; then
  fallocate -l 1G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
  echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

command -v docker >/dev/null || curl -fsSL https://get.docker.com | sh
systemctl enable --now docker

mkdir -p "$APP_DIR" && cd "$APP_DIR"
if [ ! -f .env ]; then
  umask 077
  cat > .env <<ENV
POSTGRES_PASSWORD=$(openssl rand -hex 24)
AUTH_SECRET=$(openssl rand -hex 32)
AI_MOCK=true
AI_PROVIDER=gemini
AI_MODEL=gemini-flash-lite-latest
AI_API_KEY=
# Set DOMAIN_OVERRIDE=your.domain to use your own domain instead of <ip>.sslip.io.
DOMAIN_OVERRIDE=
# Only if the GHCR package is private: a token with read:packages.
GHCR_USER=
GHCR_TOKEN=
ENV
fi

curl -fsSL "$RAW/update.sh" -o update.sh && chmod 755 update.sh
cat > /etc/systemd/system/adebietlab-update.service <<UNIT
[Unit]
Description=Pull the newest adebietlab image and config
After=docker.service network-online.target
Wants=network-online.target
[Service]
Type=oneshot
ExecStart=$APP_DIR/update.sh
UNIT
cat > /etc/systemd/system/adebietlab-update.timer <<UNIT
[Unit]
Description=Redeploy adebietlab when main gets a new image
[Timer]
OnBootSec=30s
OnUnitActiveSec=2min
[Install]
WantedBy=timers.target
UNIT
systemctl daemon-reload
systemctl enable --now adebietlab-update.timer
"$APP_DIR/update.sh"
