#!/bin/bash
set -euo pipefail
source /opt/smartedu/deploy.env

docker rm -f smartedu >/dev/null 2>&1 || true
docker run -d \
  --name smartedu \
  --restart unless-stopped \
  --env-file /opt/smartedu/smartedu.env \
  -v /var/lib/smartedu:/app/.data \
  -p 80:3001 \
  smartedu:latest
echo "SmartEdu container started."

# Wait for the HTTP server before running the Admin bootstrap so the database
# is not touched while the container is still starting.
for attempt in $(seq 1 30); do
  if curl -fsS http://127.0.0.1/api/health >/dev/null 2>&1; then
    break
  fi
  sleep 2
done

# Bootstrap the first Admin only when the operator has stored SSM parameters.
# The demo seed is never run in the deployed environment.
ADMIN_EMAIL=$(aws ssm get-parameter --region "$AWS_REGION" --name /smartedu/admin-email \
  --query Parameter.Value --output text 2>/dev/null || true)
if [ -n "$ADMIN_EMAIL" ]; then
  ADMIN_PASSWORD=$(aws ssm get-parameter --region "$AWS_REGION" --name /smartedu/admin-password \
    --with-decryption --query Parameter.Value --output text)
  docker exec \
    -e SMARTEDU_ADMIN_EMAIL="$ADMIN_EMAIL" \
    -e SMARTEDU_ADMIN_PASSWORD="$ADMIN_PASSWORD" \
    smartedu node dist/api/db/admin.js
else
  echo "Tham số /smartedu/admin-email chưa có; bỏ qua tạo Admin."
fi
