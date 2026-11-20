#!/bin/bash
set -euo pipefail
docker rm -f smartedu >/dev/null 2>&1 || true
echo "SmartEdu container stopped."
