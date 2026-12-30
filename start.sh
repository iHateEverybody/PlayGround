#!/usr/bin/env bash
set -euo pipefail

TIMEFORMAT='real %3R user %3U sys %3S'
time cd "$(dirname "$0")"
PROJECT_DIR="$(/usr/bin/time -p pwd -P)"
PORT="${PORT:-3000}"
[[ "$PORT" =~ ^[0-9]+$ ]] && (( PORT > 0 && PORT < 65536 )) || { echo 'PORT must be between 1 and 65535.' >&2; exit 1; }
: "${OPENCODE_WEB_DIR:?OPENCODE_WEB_DIR must be set for deployment metadata}"

BUILD_DIR="$PROJECT_DIR/dist"
/usr/bin/time -p mkdir -p "$OPENCODE_WEB_DIR" "$BUILD_DIR"

# This is a dependency-free static app; copying the browser assets is its build step.
/usr/bin/time -p test -f "$PROJECT_DIR/public/index.html"
/usr/bin/time -p rm -rf "$BUILD_DIR"/*
/usr/bin/time -p cp -R "$PROJECT_DIR/public/." "$BUILD_DIR/"
/usr/bin/time -p printf '{"project":"%s","directory":"%s"}\n' "$PROJECT_DIR" "$BUILD_DIR" > "$OPENCODE_WEB_DIR/deployment-output.json"

# Keep the server in the foreground so the runtime controller can supervise it.
exec /usr/bin/time -p python3 -m http.server "$PORT" --bind 0.0.0.0 --directory "$BUILD_DIR"
