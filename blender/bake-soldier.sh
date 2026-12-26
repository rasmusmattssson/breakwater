#!/bin/bash
# The soldier's body and clothes.   bash tools/turn.sh bash blender/bake-soldier.sh 2048 [only=parka,scarf | keep] [pictures, normal: "color orm normal", or pack]
# HOLD=1 leaves the result in blender/out. Builds the pieces (all, only some, or none with keep), places them in one texture, then
# bakes colour, surface and shape from the materials in soldier_paint.py. The close-up tiles come from soldier_detail.py.
cd "$(dirname "$0")/.." ; z=${1:-2048}; o=blender/out/soldier
[ -n "$BREAKWATER_TURN" ] || exec bash tools/turn.sh bash blender/bake-soldier.sh "$@" # always through the queue
mem=$(mktemp); full(){ grep -q "memory ran out" "$mem" && { echo "FAILED: memory ran out, nothing is packed or copied"; exit 1; }; }
b(){ blender -b --factory-startup -P blender/soldier.py -- "$@" 2>&1 | grep -E "^\[|rror|line [0-9]" | tee -a "$mem"; }
if [ "$2" != keep ]; then b build $2; b layout; full; fi
[ "$3" = pack ] && set -- "$1" "$2" " "      # pack: only compress what is there
started=$(mktemp); for k in ${3:-color orm normal}; do b bake=$k size=$z & done; wait; full
for k in ${3:-color orm normal}; do [ $o-$k.png -nt $started ] || { echo "FAILED: no new $o-$k.png, nothing is packed or copied"; exit 1; }; done
[ -f $o-detail.png ] && [ $o-detail.png -nt blender/soldier_detail.py ] || blender -b --factory-startup -P blender/soldier_detail.py 2>&1 | grep -E "tile\]|rror"
w(){ [ -f "$1" ] && ffmpeg -v error -y -i "$1" -vf "scale=min(iw\,${4:-9999}):-1" -c:v libwebp -pix_fmt yuv420p -quality $2 -compression_level 6 "$3"; }
w $o-color.png ${QC:-88} $o-color.webp; w $o-orm.png ${QO:-84} $o-orm.webp 2048; w $o-detail.png ${QD:-88} $o-detail.webp
ffmpeg -v error -y -i $o-normal.png -pix_fmt yuvj444p -q:v ${QN:-5} $o-normal.jpg
[ -z "$HOLD" ] && cp $o-color.webp $o-orm.webp $o-detail.webp $o-normal.jpg $o.glb $o-lite.glb src/models/ ; ls -la $o-color.webp $o-orm.webp $o-detail.webp $o-normal.jpg $o.glb $o-lite.glb | awk '{print $5,$9}'
