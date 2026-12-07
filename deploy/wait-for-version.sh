#!/bin/sh
# Waits until <url>/api/health reports the given commit (the VM timer pulls the new image within ~2 min).
# Usage: deploy/wait-for-version.sh https://1-2-3-4.sslip.io <git-sha|any> [timeout-seconds]
set -u
URL=$1; SHA=$2; LIMIT=${3:-900}; T=0
while [ "$T" -lt "$LIMIT" ]; do
  BODY=$(curl -fsS --max-time 10 "$URL/api/health" 2>/dev/null || true)
  echo "$(date +%T) $BODY"
  case "$SHA:$BODY" in
    any:*'"ok":true'*|*'"ok":true'*"\"version\":\"$SHA\""*) echo "Deployed $SHA at $URL"; exit 0 ;;
  esac
  sleep 15; T=$((T + 15))
done
echo "Timed out waiting for $SHA at $URL" >&2
exit 1
