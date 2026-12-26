#!/bin/bash
# Builds and bakes the ship's gun turret and puts it where the game reads it.   bash tools/turn.sh bash blender/ship_gun.sh 2048 [draft] [shape]
cd "$(dirname "$0")/.."; o=blender/out/ship; mkdir -p $o; z=${1:-2048}; shift
blender -b --factory-startup -P blender/ship_gun.py -- size=$z "$@" 2>&1 | grep --line-buffered -E "^\[|rror|line [0-9]" | tee $o/gun.log; grep -q "rror" $o/gun.log && exit 1
if [[ " $* " != *" shape "* ]]; then
  ffmpeg -nostdin -v error -y -i $o/ship-gun-color.png -c:v libwebp -q:v 86 src/models/ship-gun-color.webp || exit 1
  ffmpeg -nostdin -v error -y -i $o/ship-gun-orm.png -pix_fmt yuvj444p -q:v 7 src/models/ship-gun-orm.jpg; ffmpeg -nostdin -v error -y -i $o/ship-gun-normal.png -pix_fmt yuvj444p -q:v 5 src/models/ship-gun-normal.jpg
fi
cp $o/ship-gun.glb src/models/ship-gun.glb; ls -la src/models/ship-gun* | awk '{print $5, $9}'
