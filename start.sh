#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

PORT="${PORT:-3000}"
export PORT

/usr/bin/time -p test -f package.json
/usr/bin/time -p npm install --no-audit --no-fund
/usr/bin/time -p npm run check

# The app is served dynamically because HTTP and WebSocket use the same Node process.
DIST_DIR="$PWD/dist"
/usr/bin/time -p mkdir -p "$DIST_DIR"
/usr/bin/time -p rm -rf "$DIST_DIR"/*
/usr/bin/time -p cp -a client/. "$DIST_DIR"/

mkdir -p "/home/runner/work/_temp/omgithub-web"
cat > "/home/runner/work/_temp/omgithub-web/deployment-output.json" <<EOF
{"project":"$PWD","directory":"$DIST_DIR"}
EOF

exec /usr/bin/time -p npm start
