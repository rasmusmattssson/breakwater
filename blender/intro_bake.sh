#!/bin/bash
# Builds one of the film's hero objects, bakes its pictures and puts them where the game reads them.
#   bash tools/turn.sh bash blender/intro_bake.sh sleigh 2048 [draft] [only=...]      KEY=sleigh2 TO=sleigh2: under another name, for trying out next to the live one
cd "$(dirname "$0")/.." && n=$1; K=${KEY:-$n}; shift; z=${1:-2048}; shift; o=blender/out
blender -b --factory-startup -P blender/intro_$n.py -- size=$z "$@" 2>&1 | grep --line-buffered -E "^\[|rror:|line [0-9]" | tee $o/$n.log; grep -q "rror:" $o/$n.log && exit 1
sets=$(sed -n 's/^\[.*\] saved \([a-z]*\)-color.png.*/\1/p' $o/$n.log); T=
for s in $sets; do
  ffmpeg -nostdin -v error -y -i $o/$s-color.png -c:v libwebp -quality ${QC:-84} -preset photo src/models/$K-$s-color.webp || exit 1
  ffmpeg -nostdin -v error -y -i $o/$s-orm.png ${ORM:+-vf scale=$ORM:$ORM:flags=area} -pix_fmt yuvj444p -q:v ${QO:-5} src/models/$K-$s-orm.jpg; ffmpeg -nostdin -v error -y -i $o/$s-normal.png -pix_fmt yuvj444p -q:v ${QN:-5} src/models/$K-$s-normal.jpg
  T="$T ${s}Color: { file: '$K-$s-color.webp', srgb: true }, ${s}Orm: '$K-$s-orm.jpg', ${s}Normal: '$K-$s-normal.jpg',"
done
cp $o/$n.glb src/models/$K.glb
echo "// Made by blender/intro_bake.sh $n. The film's surfaces: src/intro/surfaces.js
export default { key: '$K', lazy: true, scenes: { scene: '$K.glb' }, textures: {$T } }" > src/models/$K.model.js
ls -la src/models/$K* | awk '{print $5, $9; s += $5} END {print s, "bytes together"}'
