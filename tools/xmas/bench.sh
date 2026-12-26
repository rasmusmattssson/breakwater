#!/bin/bash
# WHAT=tree VIEWS="near:2,1.6,3:0,2,0:50" LIGHT=studio|back|port bash tools/xmas/bench.sh
cd "$(dirname "$0")/../.."; node tools/shot.mjs --port ${PORT:-5211} --size ${SIZE:-1600x900} --query "only=world&auto=1&manual=1&god=1&bots=0" --script tools/xmas/bench.mjs 2>&1 | grep -vE "\[page (log|info)\]|^ *[0-9]+:|^#|^$|VERTEX|FRAGMENT|Material|useProgram"
