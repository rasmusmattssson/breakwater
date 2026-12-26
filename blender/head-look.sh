#!/bin/bash
# Clay pictures of the head, side by side:  bash blender/head-look.sh name [front,quarter,side] [more options]   -> shots/blender/<name>.png
cd "$(dirname "$0")/.." ; n=$1; v=${2:-front,quarter,side}; shift 2
bash tools/turn.sh blender -b --factory-startup -P blender/head.py -- name=$n clay=$v "$@" 2>&1 | grep -E "^\[|rror|line [0-9]"
cd shots/blender; f=(); for x in ${v//,/ }; do f+=(-i $n-$x.png); done; c=$(echo $v | tr ',' '\n' | wc -l); [ $c -gt 1 ] && ffmpeg -v error -y "${f[@]}" -filter_complex hstack=inputs=$((c)) $n.png || cp $n-$v.png $n.png
