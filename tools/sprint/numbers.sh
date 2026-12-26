#!/bin/bash
# GUN=ar CASE=run,fire bash tools/sprint/numbers.sh      the measurements of numbers.mjs, one browser per gun, side by side
cd "$(dirname "$0")/../.."; T=$(mktemp -d "${TMPDIR:-/tmp}/numbers-XXXXXX")
for g in $(echo "${GUN:-ar,smg,shotgun,sniper,pistol}" | tr , ' '); do GUN=$g node tools/shot.mjs --port ${PORT:-5212} --query "only=weapons&auto=1&manual=1&bots=0&god=1" --script tools/sprint/numbers.mjs 2>&1 | grep -v 'page info' > "$T/$g" & done; wait
for g in $(echo "${GUN:-ar,smg,shotgun,sniper,pistol}" | tr , ' '); do cat "$T/$g"; done; rm -rf "$T"
