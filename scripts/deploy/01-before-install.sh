#!/bin/bash
set -euo pipefail

# The source directory is replaced on every deployment so removed files do not
# stay in the Docker build context.
rm -rf /opt/smartedu/app
mkdir -p /opt/smartedu/app /var/lib/smartedu/uploads
# The Node image runs as uid/gid 1000 and must be able to write SQLite/uploads.
chown -R 1000:1000 /var/lib/smartedu

# A t3.micro has 1 GiB RAM. Building TypeScript/Vite inside Docker needs more
# than that, so use a 2 GiB swap file as a safety net.
if ! swapon --show | grep -q '/swapfile'; then
  if [ ! -f /swapfile ]; then
    fallocate -l 2G /swapfile || dd if=/dev/zero of=/swapfile bs=1M count=2048
    chmod 600 /swapfile
    mkswap /swapfile
  fi
  swapon /swapfile
  grep -q '^/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

systemctl is-active --quiet docker || systemctl start docker
echo "SmartEdu deploy directories, swap and Docker are ready."
