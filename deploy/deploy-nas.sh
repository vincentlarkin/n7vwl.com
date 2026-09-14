#!/bin/sh
set -eu

# Run on TrueNAS from a checked-out repository. Preserve the previous release
# and activate a clean public directory atomically. Nginx reload is explicit.
APP_ROOT=/mnt/Pool3x2/web
REPO_DIR="$APP_ROOT/.deploy_src_n7vwl"
LIVE_DIR="$APP_ROOT/n7vwl.com"
TMP_BASE="$APP_ROOT/.deploy_tmp"
TS=$(date +%Y%m%d_%H%M%S)
NEW_DIR="$TMP_BASE/n7vwl_live_$TS"
OLD_DIR="$TMP_BASE/n7vwl_old_$TS"

mkdir -p "$TMP_BASE"
git -C "$REPO_DIR" fetch --prune origin main
git -C "$REPO_DIR" reset --hard origin/main
git -C "$REPO_DIR" clean -fdx
rm -rf "$NEW_DIR" "$OLD_DIR"
mkdir -p "$NEW_DIR"
rsync -a --delete --exclude '.git' --exclude '.github' --exclude 'deploy' --exclude 'tests' --exclude 'server.js' --exclude 'package.json' "$REPO_DIR/public/" "$NEW_DIR/"
test -f "$NEW_DIR/index.html"
test ! -d "$NEW_DIR/.git"
if [ -d "$LIVE_DIR" ]; then mv "$LIVE_DIR" "$OLD_DIR"; fi
mv "$NEW_DIR" "$LIVE_DIR"
rm -rf "$OLD_DIR"
echo "Activated $LIVE_DIR from $(git -C "$REPO_DIR" rev-parse --short HEAD)"
