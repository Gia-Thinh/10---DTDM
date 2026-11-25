#!/bin/bash
set -euo pipefail
source /opt/smartedu/deploy.env
source /opt/smartedu/release/image-uri.env

ECR_REGISTRY="${IMAGE_URI%%/*}"
aws ecr get-login-password --region "$AWS_REGION" \
  | docker login --username AWS --password-stdin "$ECR_REGISTRY"
docker pull "$IMAGE_URI:latest"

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
echo "SmartEdu image $IMAGE_URI:latest pulled; runtime env written."
