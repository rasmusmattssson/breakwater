#!/bin/bash
# First-person pictures without retyping the address:  GUN=smg SET=hip,ads bash tools/weapons/fp.sh [fp|studio|equip|full] [&extra=query]
cd "$(dirname "$0")/../.."; n=${1:-fp}; m=${MODS:-weapons,world}; [ $n = studio ] && m=none
node tools/shot.mjs --port ${PORT:-5215} --query "only=$m&auto=1&manual=1&bots=0&god=1$2" --script tools/weapons/$n.mjs 2>&1 | grep -v "page info\|GPU stall"
