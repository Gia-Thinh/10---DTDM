#!/bin/bash
set -euo pipefail
if [ ! -f /opt/smartedu/deploy.env ]; then
  echo "/opt/smartedu/deploy.env is missing; user data did not finish." >&2
  exit 1
fi
source /opt/smartedu/deploy.env

APP_DIR=/opt/smartedu/app
if [ ! -f "$APP_DIR/Dockerfile" ]; then
  echo "Dockerfile not found in $APP_DIR; deployment artifact is incomplete." >&2
  exit 1
fi

APP_ORIGIN=$(aws ssm get-parameter \
  --region "$AWS_REGION" \
  --name /smartedu/app-origin \
  --query Parameter.Value \
  --output text)

# CloudFront uses HTTPS; the direct-EC2 fallback is HTTP until the account is
# verified for CloudFront. Secure cookies would not be sent over plain HTTP.
if [[ "$APP_ORIGIN" == https://* ]]; then
  COOKIE_SECURE=true
else
  COOKIE_SECURE=false
fi

cat > /opt/smartedu/smartedu.env <<EOF
HOST=0.0.0.0
PORT=3001
APP_ORIGIN=$APP_ORIGIN
DATABASE_PATH=/app/.data/smartedu.sqlite
UPLOAD_DIR=/app/.data/uploads
COOKIE_SECURE=$COOKIE_SECURE
NEAR_DUE_DAYS=3
EOF
chmod 600 /opt/smartedu/smartedu.env

# Build directly on the instance. The old container keeps serving until the
# new image is built and started by 03-application-start.sh.
cd "$APP_DIR"
DOCKER_BUILDKIT=1 docker build -t smartedu:latest .
echo "SmartEdu image built on the instance."
