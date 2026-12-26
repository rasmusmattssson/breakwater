#!/bin/bash
# GUN=ar,smg SP=6.5 PORT=5212 TAG=-x bash tools/sprint/stride.sh     N=10 frames, ROWS=side,front,back, RUN=1 without the sprint flag, PICS=0 numbers only
cd "$(dirname "$0")/../.."; for g in $(echo "${GUN:-ar}" | tr , ' '); do GUN=$g node tools/shot.mjs --port ${PORT:-5212} --query "only=soldiers,weapons&auto=1&manual=1&bots=11&god=1" --script tools/sprint/stride.mjs 2>&1 | grep -v 'page info' & done; wait
