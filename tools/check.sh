#!/bin/bash
# Every check of the combined game, side by side:  bash tools/check.sh   (needs the dev server on port 5204)
cd "$(dirname "$0")/.."; O=$(mktemp -d "${TMPDIR:-/tmp}/breakwater-XXXXXX")
t() { local n=$1 s=$SECONDS; shift; "$@" > "$O/$n.log" 2>&1; echo "$n: exit $?, $(grep -ac '^PASS' "$O/$n.log") passed, $((SECONDS - s)) s"; grep -aEv '^PASS|page info|^saved' "$O/$n.log" | head -${LINES_MAX:-14} | sed 's/^/    /'; }
# bash tools/check.sh flow   runs only the real-time menu and match flow
S="node tools/shot.mjs --port ${PORT:-5204}"
if [ "$1" != flow ]; then
t arena $S --query "stub=world,ai&auto=1&manual=1" --script tools/coretest.mjs &
t world $S --query "auto=1&manual=1" --script tools/world/play.mjs &
t match $S --query "only=match&manual=1" --script tools/ui/match.mjs &
wait; fi
[ "$1" = flow ] || t trackpad $S --query "bots=0&auto=1" --script tools/ui/trackpad.mjs
[ "$1" = flow ] || PORT=${PORT:-5204} bash tools/hold/check.sh
for p in menu pause fight loose; do t flow-$p env PART=$p $S --query "intro=0" --script tools/ui/flow.mjs & done; wait
for p in wait fast click; do t launch-$p env PART=$p $S --query "seed=7" --script tools/core/launch.mjs & done; wait
