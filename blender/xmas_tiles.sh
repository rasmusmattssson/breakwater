#!/bin/bash
set -e; cd "$(dirname "$0")/.."; T=${TMPDIR:-/tmp}/xmas-tiles; blender -b --factory-startup -P blender/xmas_tiles.py -- out=$T | grep -E "tiles|Error|line"; test -f $T/snow.png
cwebp -quiet -q 84 -m 6 -sharp_yuv $T/bark.png -o src/models/fir-bark.webp; ffmpeg -loglevel error -y -i $T/bark-normal.png -pix_fmt yuvj444p -q:v 6 src/models/fir-bark-normal.jpg; ffmpeg -loglevel error -y -i $T/snow.png -pix_fmt yuvj444p -q:v 3 src/models/xmas-snow.jpg; ls -la src/models/fir-bark* src/models/xmas-snow.jpg | awk '{print $5,$9}'
