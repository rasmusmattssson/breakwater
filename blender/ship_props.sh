#!/bin/bash
# Builds and bakes the small things on board and puts them where the game reads it.   bash tools/turn.sh bash blender/ship_props.sh 2048 [draft] [shape]
cd "$(dirname "$0")/.."; o=blender/out/ship; mkdir -p $o; z=${1:-2048}; shift
blender -b --factory-startup -P blender/ship_props.py -- size=$z "$@" 2>&1 | grep --line-buffered -E "^\[|rror|line [0-9]" | tee $o/props.log; grep -q "rror" $o/props.log && exit 1
if [[ " $* " != *" shape "* ]]; then
  ffmpeg -nostdin -v error -y -i $o/ship-props-color.png -c:v libwebp -q:v 86 src/models/ship-props-color.webp || exit 1
  ffmpeg -nostdin -v error -y -i $o/ship-props-orm.png -pix_fmt yuvj444p -q:v 7 src/models/ship-props-orm.jpg; ffmpeg -nostdin -v error -y -i $o/ship-props-normal.png -pix_fmt yuvj444p -q:v 5 src/models/ship-props-normal.jpg
fi
cp $o/ship-props.glb src/models/ship-props.glb; ls -la src/models/ship-props* | awk '{print $5, $9}'
