#!/bin/bash
# Runs one script at the three screen sizes at the same time:  PORT=5222 bash tools/ui/sizes.sh tools/ui/shots.mjs
cd "$(dirname "$0")/../.."
for z in 1280x720 1600x900 2560x1440; do node tools/shot.mjs --port ${PORT:-5222} --size $z --query "${Q:-manual=1&intro=0}" --script "$1" > "${TMPDIR:-/tmp}/ui-$z.log" 2>&1 & done
wait
for z in 1280x720 1600x900 2560x1440; do echo "== $z"; grep -Ev '^saved|page info' "${TMPDIR:-/tmp}/ui-$z.log"; done
