#!/bin/bash
set -euo pipefail
for attempt in $(seq 1 30); do
  if curl -fsS http://127.0.0.1/api/health | grep -q '"status":"ok"'; then
    echo "SmartEdu health check passed."
    exit 0
  fi
  sleep 2
done
echo "SmartEdu health check failed after 60 seconds." >&2
docker logs --tail 100 smartedu >&2 || true
exit 1
