#!/bin/bash
# Builds and bakes the player's gloved arm: src/models/hands.glb and four pictures.   bash tools/turn.sh bash blender/hands-bake.sh 2048
# The sleeve's folds come from blender/out/hands-sleeve.npy. Missing? First: bash tools/turn.sh blender -b --factory-startup -P blender/hands_sleeve.py
cd "$(dirname "$0")/.." ; z=${1:-2048}
[ -f blender/out/hands-sleeve.npy ] || blender -b --factory-startup -P blender/hands_sleeve.py < /dev/null 2>&1 | grep -E "^\[|rror|, line [0-9]"
blender -b --factory-startup -P blender/hands_build.py -- export bake=mask,normal,zone,surface size=$z < /dev/null 2>&1 | grep -E "^\[|rror|, line [0-9]"
blender -b --factory-startup -P blender/hands_heal.py < /dev/null 2>&1 | grep -E "^\[|rror|, line [0-9]"      # stray dots in the folds between the fingers
for m in mask normal zone surface; do ffmpeg -v error -y -i blender/out/hands-$m.png -pix_fmt yuvj444p -q:v 3 src/models/hands-$m.jpg; done; ls -la src/models/hands* | awk '{print $5,$9}'
