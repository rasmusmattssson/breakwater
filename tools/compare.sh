#!/bin/bash
# Pictures of the code-only and the Blender models side by side:  bash tools/compare.sh   -> shots/compare/cmp-*.png
cd "$(dirname "$0")/.."; mkdir -p shots/compare; Q="only=world,soldiers,fx&auto=1&manual=1&seed=7"; S="node tools/shot.mjs --dpr 2"
OUT=code $S --query "$Q&models=code" --script tools/compare.mjs > shots/compare/code.log 2>&1 & OUT=blender $S --query "$Q" --script tools/compare.mjs > shots/compare/blender.log 2>&1 & wait
grep -h "rror\|warn\|FAILED" shots/compare/*.log
cd shots/compare; for n in portrait near mid far squad; do
  case $n in far) c="crop=1100:1240:1050:280";; mid) c="crop=1300:1460:950:170";; *) c="crop=1600:1800:800:0";; esac
  ffmpeg -v error -y -i code-$n.png -i blender-$n.png -filter_complex "[0]$c[a];[1]$c[b];[a][b]hstack" cmp-$n.png & done; wait
