#!/bin/bash
# bash tools/turn.sh bash blender/xmas_fir_twigs.sh [size]      twig sheet for firs and garlands -> src/models/fir-*
set -e; cd "$(dirname "$0")/.."; S=${1:-2048}; T=${TMPDIR:-/tmp}/xmas-fir-twigs
blender -b --factory-startup -P blender/xmas_fir_twigs.py -- size=$S out=$T | grep -E "needles|picture|done|Error|error|line" ; test -f $T/color.png
cwebp -quiet -q 86 -m 6 -sharp_yuv $T/color.png -o src/models/fir-color.webp
for k in mask normal; do ffmpeg -loglevel error -y -i $T/$k.png -pix_fmt yuvj444p -q:v ${Q:-6} src/models/fir-$k.jpg; done
ls -la src/models/fir-* | awk '{print $5,$9}'
