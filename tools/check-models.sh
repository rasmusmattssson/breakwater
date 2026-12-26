#!/bin/bash
# Checks that the Blender models behave like the old ones: bones, hands, falling down, aiming, fire rate, cost.   bash tools/check-models.sh [&models=code]
cd "$(dirname "$0")/.."; mkdir -p shots/checks shots/ui shots/soldiers shots/weapons; X=$1
S="node tools/shot.mjs"; QS="only=soldiers&auto=1&manual=1&seed=7$X"; QW="only=weapons&auto=1&manual=1&bots=0&god=1$X"
$S --query "bots=0&auto=1$X" --script tools/ui/trackpad.mjs > shots/checks/trackpad.log 2>&1 &
for p in numbers ragcheck cost; do $S --query "$QS" --script tools/soldiers/$p.mjs > shots/checks/$p.log 2>&1 & done; wait
for p in rate aim ammo nade; do PART=$p $S --query "$QW" --script tools/weapons/check.mjs > shots/checks/w-$p.log 2>&1 & done; wait
for p in melee balance budget; do PART=$p $S --query "$QW" --script tools/weapons/check.mjs > shots/checks/w-$p.log 2>&1 & done; wait
for f in shots/checks/*.log; do echo "$(basename $f .log): passed $(grep -ciE '^ *(ok|pass)' $f), failed $(grep -cE 'FAIL|page error|page crash' $f)"; done; grep -hE 'FAIL|page error|page crash' shots/checks/*.log | head
