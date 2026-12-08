#!/bin/sh
set -eu
# Keep this task's dependencies, caches, build output and temporary files external.
ourground_source=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
ourground_work=$(dirname -- "$ourground_source")
case "$ourground_work" in '/Volumes/Penuel Back/OurGround-Work/'*) ;; *) printf '%s\n' 'Run this helper from the authorized Penuel Back V2 workspace.' >&2; exit 1;; esac
[ -d '/Volumes/Penuel Back' ] && [ -w "$ourground_work" ] || exit 1
if [ -x '/Users/admin/.nvm/versions/node/v24.22.1/bin/node' ]; then PATH='/Users/admin/.nvm/versions/node/v24.22.1/bin':"$PATH"; export PATH; fi
export TMPDIR="$ourground_work/tmp"
export npm_config_cache="$ourground_work/cache/npm"
export NODE_COMPILE_CACHE="$ourground_work/cache/node"
export PLAYWRIGHT_BROWSERS_PATH="$ourground_work/cache/playwright"
mkdir -p "$TMPDIR" "$npm_config_cache" "$NODE_COMPILE_CACHE" "$PLAYWRIGHT_BROWSERS_PATH"
cd "$ourground_source"
node scripts/check-node.mjs
if [ "$#" -eq 0 ]; then set -- npm run dev; fi
exec "$@"
