#!/bin/bash
# The checks this part must pass, with the whole game loaded:  PORT=5222 bash tools/ui/all.sh
# Prints only what is not a PASS, and how long each took. The dev server must run on that port.
cd "$(dirname "$0")/../.."; O="${TMPDIR:-/tmp}/ui-tests"; mkdir -p "$O"
t() { local n=$1 s=$SECONDS; shift; "$@" > "$O/$n.log" 2>&1; echo "$n: $(grep -c '^PASS' "$O/$n.log") passed, $(( SECONDS - s )) s"; grep -Ev '^PASS|\[page info\]|^saved|^undefined' "$O/$n.log" | sed 's/^/    /'; }
S="node tools/shot.mjs --port ${PORT:-5222}"
for p in menu pause fight loose; do t flow-$p env PART=$p $S --query "intro=0" --script tools/ui/flow.mjs & done
t match $S --query "only=match&manual=1" --script tools/ui/match.mjs &
t core  $S --query "only=ui,match&auto=1&manual=1" --script tools/ui/core.mjs &
wait
t trackpad $S --query "bots=0&auto=1" --script tools/ui/trackpad.mjs
