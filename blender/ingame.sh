#!/bin/bash
# In-game pictures of the soldiers, three browsers at once.   bash blender/ingame.sh [extra query]
cd "$(dirname "$0")/.."; Q="only=soldiers&auto=1&manual=1&seed=7$1"
for v in ${V:-aim,crouch close lineup,run}; do V=$v node tools/shot.mjs --query "$Q" --script tools/soldiers/lineup.mjs > shots/blender/game-$v.log 2>&1 & done; wait; grep -hi "error\|warn\|models\]\|soldiers\]\|fail" shots/blender/game-*.log | sort | uniq -c | head -20
