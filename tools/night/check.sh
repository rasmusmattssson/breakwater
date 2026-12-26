#!/bin/bash
# Everything about The Long Night:  PORT=5204 bash tools/night/check.sh        a good minute; prints only what is not a PASS. NIGHTS=200 plays that many on each setting (about twelve minutes)
# the real game with real keys (being helped and helping, won, lost), X beside a zipline, going down at awkward moments and every way out of it, the sounds, the heaviest view with the King, nobody appearing in plain sight, and nights of bots in plain Node.
cd "$(dirname "$0")/../.."; O=$(mktemp -d "${TMPDIR:-/tmp}/breakwater-night-XXXXXX"); mkdir -p shots/night
t() { local n=$1 s=$SECONDS; shift; "$@" > "$O/$n.log" 2>&1; echo "$n: exit $?, $(grep -ac '^PASS' "$O/$n.log") passed, $((SECONDS - s)) s"; grep -aEv '^PASS|page info|^saved' "$O/$n.log" | head -${LINES_MAX:-14} | cut -c1-300 | sed 's/^/    /'; }
S="node tools/shot.mjs --port ${PORT:-5204}"; A="night=1&mode=night&auto=1&manual=1&intro=0&seed=5"
for p in up won; do t night-$p env PART=$p $S --size 1280x720 --query "intro=0&seed=7&night=1" --script tools/night/play.mjs & done; wait
t night-lost env PART=lost $S --size 1280x720 --query "intro=0&seed=7&night=1" --script tools/night/play.mjs &
t night-zip $S --size 640x360 --query "$A&god=1" --script tools/night/zip.mjs & wait
t night-sounds $S --size 640x360 --query "$A" --script tools/night/sounds.mjs &
LINES_MAX=9 t night-heavy $S --query "$A&god=1" --script tools/night/heavy.mjs & wait
for p in "fall hands" "gift ways" room; do for q in $p; do t night-$q env PART=$q $S --size 640x360 --query "$A" --script tools/night/edges.mjs & done; wait; done
LINES_MAX=20 t night-arrive nice -n 10 node tools/night/arrive.mjs
for d in recruit regular veteran; do LINES_MAX=2 t nights-$d nice -n 10 node tools/night/nights.mjs --n ${NIGHTS:-8} --jobs 1 --difficulty $d & done; wait
