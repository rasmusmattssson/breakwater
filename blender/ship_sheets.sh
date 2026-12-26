#!/bin/bash
# Paints the ship's texture sheets and puts them where the game reads them.   bash tools/turn.sh bash blender/ship_sheets.sh 2048 [steel deck ...]
cd "$(dirname "$0")/.."; o=blender/out/ship; mkdir -p $o; z=${1:-1024}; shift; py=$(ls /Applications/Blender.app/Contents/Resources/*/python/bin/python3.* | grep -v config | head -1); names=${*:-steel deck}; set -o pipefail
for s in $names; do PYTHONDONTWRITEBYTECODE=1 "$py" blender/ship_sheets.py size=$z only=$s out=$o & done; wait
for s in $names; do [ -f $o/$s-color.png ] || exit 1
  cwebp -quiet -q ${QC:-82} -m 6 -sharp_yuv $o/$s-color.png -o src/models/ship-$s-color.webp; ffmpeg -nostdin -v error -y -i $o/$s-orm.png -pix_fmt yuvj444p -q:v ${QO:-9} src/models/ship-$s-orm.jpg; ffmpeg -nostdin -v error -y -i $o/$s-normal.png -pix_fmt yuvj444p -q:v ${QN:-6} src/models/ship-$s-normal.jpg
done; ls -la src/models/ship* | awk '{print $5, $9; s += $5} END {print s, "bytes together"}'
