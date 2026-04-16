#!/usr/bin/env bash
# Installs the launchd agent. The agent runs a native Swift daemon that subscribes
# to Music.app's distributed playerInfo notifications and invokes scripts/update.js
# on each event — no polling.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
NODE_BIN="${NODE_BIN:-$(command -v node || true)}"
SWIFTC_BIN="${SWIFTC_BIN:-$(command -v swiftc || true)}"

if [[ -z "$NODE_BIN" ]]; then
  echo "error: node not found on PATH. Install Node.js or set NODE_BIN=/path/to/node." >&2
  exit 1
fi

WATCHER_SRC="$ROOT/agent/music-watcher.swift"
WATCHER_BIN="$ROOT/bin/music-watcher"

if [[ ! -x "$WATCHER_BIN" || "$WATCHER_SRC" -nt "$WATCHER_BIN" ]]; then
  if [[ -z "$SWIFTC_BIN" ]]; then
    echo "error: swiftc not found. Install Xcode command line tools (xcode-select --install) or set SWIFTC_BIN." >&2
    exit 1
  fi
  echo "Compiling $WATCHER_SRC → $WATCHER_BIN"
  mkdir -p "$ROOT/bin"
  "$SWIFTC_BIN" -O "$WATCHER_SRC" -o "$WATCHER_BIN"
fi

LABEL="com.user.applemusic-profile"
TEMPLATE="$ROOT/agent/${LABEL}.plist.template"
TARGET_DIR="$HOME/Library/LaunchAgents"
TARGET="$TARGET_DIR/${LABEL}.plist"

mkdir -p "$TARGET_DIR"

CONFIG_DIR="$HOME/.config/github-now-playing"
CONFIG_FILE="$CONFIG_DIR/config.json"
if [[ ! -f "$CONFIG_FILE" ]]; then
  mkdir -p "$CONFIG_DIR"
  cat > "$CONFIG_FILE" <<'JSON'
{
  "theme": "dark",
  "accent": "#fa233b",
  "size": "medium",
  "compact": false,
  "private": false,
  "showAlbum": true,
  "showVisualizer": true,
  "artworkShape": "rounded",
  "idleMode": "last-played"
}
JSON
  echo "Wrote default config: $CONFIG_FILE"
fi

ENV_FILE="$(mktemp)"
trap 'rm -f "$ENV_FILE"' EXIT
append_env() {
  local key="$1" val="$2"
  [[ -z "$val" ]] && return
  printf '    <key>%s</key>\n    <string>%s</string>\n' "$key" "$val" >> "$ENV_FILE"
}
append_env "PUSH_URL"   "${PUSH_URL:-}"
append_env "PUSH_TOKEN" "${PUSH_TOKEN:-}"

awk -v node="$NODE_BIN" -v root="$ROOT" -v envfile="$ENV_FILE" '
  /__EXTRA_ENV__/ {
    while ((getline line < envfile) > 0) print line
    close(envfile)
    next
  }
  { gsub(/__NODE__/, node); gsub(/__ROOT__/, root); print }
' "$TEMPLATE" > "$TARGET"

if launchctl list | grep -q "$LABEL"; then
  launchctl bootout "gui/$(id -u)/$LABEL" 2>/dev/null || launchctl unload "$TARGET" 2>/dev/null || true
fi

launchctl bootstrap "gui/$(id -u)" "$TARGET" 2>/dev/null || launchctl load "$TARGET"
launchctl kickstart -k "gui/$(id -u)/$LABEL" 2>/dev/null || true

echo "Installed: $TARGET"
echo "Node:      $NODE_BIN"
echo "Root:      $ROOT"
echo "Config:    $CONFIG_FILE"
echo "Logs:      /tmp/applemusic-profile.log (stdout) /tmp/applemusic-profile.err (stderr)"
echo "Output:    $ROOT/output/now-playing.svg"
echo
echo "To uninstall: ./agent/uninstall.sh"
