#!/bin/bash
# Bakes presents, bows and the tarpaulin and puts them where the game reads them.
#   bash tools/turn.sh bash blender/xmas_wraps.sh 2048 [draft] [shape]
cd "$(dirname "$0")/.."; o=blender/out/xmas; mkdir -p $o; z=${1:-2048}; shift
blender -b --factory-startup -P blender/xmas_wraps.py -- size=$z "$@" 2>&1 | grep --line-buffered -E "^\[|rror|line [0-9]" | tee $o/xmas-wraps.log; grep -q "rror" $o/xmas-wraps.log && exit 1
[ -n "${KEEP:-}" ] && exit 0
for s in gifts tarp; do
  ffmpeg -nostdin -v error -y -i $o/$s-orm.png -pix_fmt yuvj444p -q:v 8 src/models/xmas-$s-orm.jpg; ffmpeg -nostdin -v error -y -i $o/$s-normal.png -pix_fmt yuvj444p -q:v $([ $s = tarp ] && echo 8 || echo 6) src/models/xmas-$s-normal.jpg
done
cp $o/xmas-wraps.glb src/models/xmas-wraps.glb; ls -la src/models/xmas-* | awk '{print $5, $9; s += $5} END {print s, "bytes together"}'
