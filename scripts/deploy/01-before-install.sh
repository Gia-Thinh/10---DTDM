#!/bin/bash
set -euo pipefail
mkdir -p /var/lib/smartedu/uploads /opt/smartedu
# The Node image runs as uid/gid 1000 and must be able to write SQLite/uploads.
chown -R 1000:1000 /var/lib/smartedu
systemctl is-active --quiet docker || systemctl start docker
echo "SmartEdu deploy directories ready."
