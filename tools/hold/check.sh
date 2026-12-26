#!/bin/bash
# Everything about the mode Hold:  PORT=5204 bash tools/hold/check.sh        about a minute and a half; prints only what is not a PASS
# rules in plain Node, twelve whole matches of bots, the markers, and the real game with real keys (lobby, taking a place, the ship's guns, deaths by its shells, the turrets, the end).
cd "$(dirname "$0")/../.."; O=$(mktemp -d "${TMPDIR:-/tmp}/breakwater-hold-XXXXXX")
t() { local n=$1 s=$SECONDS; shift; "$@" > "$O/$n.log" 2>&1; echo "$n: exit $?, $(grep -ac '^PASS' "$O/$n.log") passed, $((SECONDS - s)) s"; grep -aEv '^PASS|page info|^saved' "$O/$n.log" | head -${LINES_MAX:-14} | cut -c1-300 | sed 's/^/    /'; }
S="node tools/shot.mjs --port ${PORT:-5204}"; mkdir -p shots/hold
t hold-rules node tools/hold/rules.mjs
t hold-take env PART=take TAG=-take $S --size 1280x720 --query "intro=0&seed=7" --script tools/hold/play.mjs &
t hold-guns env PART=guns TAG=-guns $S --size 1600x900 --query "intro=0&seed=7" --script tools/hold/play.mjs &
t hold-markers $S --size 1280x720 --query "auto=1&manual=1&mode=hold&seed=4" --script tools/hold/markers.mjs & wait
t hold-storm env STORM=1 $S --size 1280x720 --query "auto=1&manual=1&mode=hold&seed=4" --script tools/hold/markers.mjs
A="auto=1&manual=1&mode=hold&seed=4"
t hold-shells $S --size 640x360 --query "$A" --script tools/hold/shells.mjs &
t hold-turrets $S --size 640x360 --query "$A" --script tools/hold/turrets.mjs &
LINES_MAX=20 t hold-matches node tools/hold/matches.mjs --n 12 --jobs 4 & wait
