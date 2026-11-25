#!/bin/bash
set -euo pipefail
# Keep the old container running while the new image is built. The replacement
# happens in 03-application-start.sh after a successful build, which avoids
# downtime when a build fails.
echo "SmartEdu container will be replaced after the new image is built."
