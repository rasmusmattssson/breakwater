#!/bin/bash
# Builds and bakes what the sniper in the woods wears and puts it where the game reads it.
#   bash tools/turn.sh bash blender/scout_cape.sh 2048 [draft] [shape]        look=front,side [at=0,0,1.6 dist=1.2 face=f1]: only a quick picture of the shapes
cd "$(dirname "$0")/.."; o=blender/out/scout-cape; mkdir -p $o shots/blender; z=${1:-2048}; shift
blender -b --factory-startup -P blender/scout_cape.py -- size=$z "$@" 2>&1 | grep --line-buffered -E "^\[|rror|line [0-9]" | tee $o/cape.log; grep -q "rror" $o/cape.log && exit 1
case "$*" in *look=*) exit;; esac
# the three pictures lie above one another in one file: the shader reads them as three layers
grep -q "saved cape-normal" $o/cape.log && { ffmpeg -nostdin -v error -y -i $o/cape-color.png -i $o/cape-orm.png -i $o/cape-normal.png -filter_complex "[0]scale=${W:-1536}:-1:flags=area,format=rgb24[a];[1]scale=${W:-1536}:-1:flags=area,format=rgb24[b];[2]scale=${W:-1536}:-1:flags=area,format=rgb24[c];[a][b][c]vstack=3" -pix_fmt yuvj444p -q:v ${QJ:-5} src/models/cape-maps.jpg || exit 1; }
cp $o/cape.glb $o/cape-lite.glb src/models/; ls -la src/models/cape* | awk '{print $5, $9; s += $5} END {print s, "bytes together"}'
