#!/bin/bash
# Packs the tiling surfaces (blender/port_surfaces.py) into three strips for the game, one surface above the other in the order of NAMES.   bash blender/port_put.sh
cd "$(dirname "$0")/out/port" || exit 1; M=../../../src/models; n="painted boards plate cast rock litter ballast bark end"; k=0; for i in $n; do k=$((k+1)); done
for w in color normal data; do i=(); for s in $n; do i+=(-i "$s-$w.png"); done; ffmpeg -y -loglevel error "${i[@]}" -filter_complex "vstack=inputs=$k" "strip-$w.png"; done
cwebp -quiet -q 82 -m 6 strip-color.png -o $M/port-surfaces-color.webp; ffmpeg -y -loglevel error -i strip-normal.png -pix_fmt yuvj444p -q:v 5 $M/port-surfaces-normal.jpg; ffmpeg -y -loglevel error -i strip-data.png -pix_fmt yuvj444p -q:v 7 $M/port-surfaces-data.jpg; ls -la $M/port-surfaces-*
