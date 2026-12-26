#!/bin/bash
# Bakes the snowman and the nutcracker and puts them where the game reads them.
#   bash tools/turn.sh bash blender/xmas_figures.sh 2048 [draft] [only=snowman]
cd "$(dirname "$0")/.."; o=blender/out/xmas; mkdir -p $o; z=${1:-2048}; shift
blender -b --factory-startup -P blender/xmas_figures.py -- size=$z "$@" 2>&1 | grep --line-buffered -E "^\[|rror|line [0-9]" | tee $o/xmas-figures.log; grep -q "rror" $o/xmas-figures.log && exit 1
for s in $(sed -n 's/^\[.*\] saved \([a-z]*\)-color.png.*/\1/p' $o/xmas-figures.log); do
  ffmpeg -nostdin -v error -y -i $o/$s-color.png -c:v libwebp -quality ${QC:-84} -preset photo src/models/xmas-$s-color.webp || exit 1
  ffmpeg -nostdin -v error -y -i $o/$s-orm.png -pix_fmt yuvj444p -q:v $([ $s = nutcracker ] && echo 8 || echo 6) src/models/xmas-$s-orm.jpg; ffmpeg -nostdin -v error -y -i $o/$s-normal.png -pix_fmt yuvj444p -q:v 8 src/models/xmas-$s-normal.jpg
done
[ -z "${KEEP:-}" ] && cp $o/xmas-figures.glb src/models/xmas-figures.glb; ls -la src/models/xmas-* | awk '{print $5, $9; s += $5} END {print s, "bytes together"}'
