#!/bin/bash
# Makes the heads: shapes, skin and hair.   bash tools/turn.sh bash blender/bake-head.sh [size] [cut]      cut: also make a new light mesh (after changing head_shape.py)
# HOLD=1: leave everything in blender/out, for a switch by hand together with the code
cd "$(dirname "$0")/.." ; z=${1:-1024}; o=blender/out
[ -n "$BREAKWATER_TURN" ] || exec bash tools/turn.sh bash blender/bake-head.sh "$@" # always through the queue
mem=$(mktemp)
blender -b --factory-startup -P blender/head.py -- make size=$z $2 $3 ${HOLD:+hold} 2>&1 | grep -E "^\[|rror|line [0-9]" | tee "$mem"
grep -q "memory ran out" "$mem" && { echo "FAILED: memory ran out, nothing is packed or copied"; exit 1; }
ffmpeg -v error -y -i $o/head-color.png -pix_fmt yuvj420p -q:v ${QC:-3} $o/head-color.jpg; ffmpeg -v error -y -i $o/head-normal.png -pix_fmt yuvj444p -q:v ${QN:-6} $o/head-normal.jpg; ffmpeg -v error -y -i $o/head-hair.png -pix_fmt yuvj444p -q:v 3 $o/head-hair.jpg
F="$o/head-color.jpg $o/head-normal.jpg $o/head-hair.jpg"; [ -z "$HOLD" ] && cp $F src/models/ && ls -la src/models/head* | awk '{print $5,$9}' || ls -la $F $o/head*.glb | awk '{print $5,$9}'
