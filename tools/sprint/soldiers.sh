#!/bin/bash
# GUN=ar,smg SP=6.5 TAG=-x bash tools/sprint/soldiers.sh    one browser per gun, side by side. RUN=1: running without the sprint flag. PICS=0: numbers only
cd "$(dirname "$0")/../.."; T=$(mktemp -d "${TMPDIR:-/tmp}/soldiers-XXXXXX")
for g in $(echo "${GUN:-ar,smg,shotgun,sniper,pistol}" | tr , ' '); do GUN=$g node tools/shot.mjs --port ${PORT:-5212} --query "only=soldiers,weapons&auto=1&manual=1&bots=11&god=1" --script tools/sprint/soldiers.mjs 2>&1 | grep -v 'page info' > "$T/$g" & done; wait
for g in $(echo "${GUN:-ar,smg,shotgun,sniper,pistol}" | tr , ' '); do cat "$T/$g"; done; rm -rf "$T"
