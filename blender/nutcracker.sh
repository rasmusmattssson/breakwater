#!/bin/bash
# Builds and bakes the nutcracker and puts it where the game reads it.
#   bash tools/turn.sh bash blender/nutcracker.sh 2048 [draft] [shape]
cd "$(dirname "$0")/.."; o=blender/out/nutcracker; mkdir -p $o; z=${1:-2048}; shift
blender -b --factory-startup -P blender/nutcracker.py -- size=$z "$@" 2>&1 | grep --line-buffered -E "^\[|rror|line [0-9]" | tee $o/nutcracker.log; grep -q "rror" $o/nutcracker.log && exit 1
grep -q "saved nutcracker-blue" $o/nutcracker.log && for t in red blue; do ffmpeg -nostdin -v error -y -i $o/nutcracker-$t.png -c:v libwebp -quality ${QC:-84} -preset photo src/models/nutcracker-$t.webp || exit 1; done
grep -q "saved nutcracker-blue" $o/nutcracker.log && for t in orm normal; do ffmpeg -nostdin -v error -y -i $o/nutcracker-$t.png -pix_fmt yuvj444p -q:v ${QJ:-6} src/models/nutcracker-$t.jpg || exit 1; done
cp $o/nutcracker.glb src/models/nutcracker.glb; ls -la src/models/nutcracker* | awk '{print $5, $9; s += $5} END {print s, "bytes together"}'
