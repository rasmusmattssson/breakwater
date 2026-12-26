#!/bin/bash
# All finished pictures of the film's objects from blender/out to src/models, at the sizes and qualities the 25 MB allow. No baking. Run after a bake.
cd "$(dirname "$0")/.." && M=src/models o=blender/out
col() { ffmpeg -nostdin -v error -y -i $o/$1-color.png -vf "scale=${3}:${3}:flags=area" -c:v libwebp -quality $4 -preset photo -compression_level 6 $M/$2-$1-color.webp; }
pic() { ffmpeg -nostdin -v error -y -i $o/$1-$3.png -vf "scale=${4}:${4}:flags=area" -pix_fmt yuvj444p -huffman optimal -q:v $5 $M/$2-$1-$3.jpg; }
for s in hull fit; do col $s sleigh-film 4096 70; pic $s sleigh-film orm 2048 9; pic $s sleigh-film normal 3072 8; done
col gate intro-gate 2048 76; pic gate intro-gate orm 1536 8; pic gate intro-gate normal 2048 8; col gifts intro-gifts 2048 76; pic gifts intro-gifts orm 1024 6; pic gifts intro-gifts normal 2048 8
for s in coat tack; do col $s sleigh-deer 2048 72; pic $s sleigh-deer orm 1024 7; pic $s sleigh-deer normal 1536 10; done
col suit sleigh-santa 2048 80; pic suit sleigh-santa orm 1024 6; pic suit sleigh-santa normal 1536 6; col wool sleigh-santa 2048 66; pic wool sleigh-santa orm 1024 8; pic wool sleigh-santa normal 1024 7; pic face sleigh-santa normal 1024 6
ls -la $M | grep -E ' (intro-|sleigh|film-snow)' | awk '{s+=$5; print $5,$9} END {print s/1e6, "MB"}'
