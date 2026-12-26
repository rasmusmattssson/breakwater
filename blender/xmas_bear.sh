#!/bin/bash
# Bakes the teddy bear and puts it where the game reads it.   bash tools/turn.sh bash blender/xmas_bear.sh 1024 [draft]
cd "$(dirname "$0")/.."; o=blender/out/xmas; mkdir -p $o; z=${1:-1024}; shift
blender -b --factory-startup -P blender/xmas_bear.py -- size=$z "$@" 2>&1 | grep --line-buffered -E "^\[|rror|line [0-9]" | tee $o/xmas-bear.log; grep -q "rror" $o/xmas-bear.log && exit 1
ffmpeg -nostdin -v error -y -i $o/bear-color.png -c:v libwebp -quality 84 -preset photo src/models/xmas-bear-color.webp; ffmpeg -nostdin -v error -y -i $o/bear-orm.png -pix_fmt yuvj444p -q:v 6 src/models/xmas-bear-orm.jpg; ffmpeg -nostdin -v error -y -i $o/bear-normal.png -pix_fmt yuvj444p -q:v 6 src/models/xmas-bear-normal.jpg
cp $o/xmas-bear.glb src/models/; ls -la src/models/xmas-bear* | awk '{print $5, $9}'
