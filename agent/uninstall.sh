#!/usr/bin/env bash
set -euo pipefail

LABEL="com.user.applemusic-profile"
TARGET="$HOME/Library/LaunchAgents/${LABEL}.plist"

launchctl bootout "gui/$(id -u)/$LABEL" 2>/dev/null || launchctl unload "$TARGET" 2>/dev/null || true
rm -f "$TARGET"

echo "Uninstalled: $TARGET"
