#!/bin/bash
# Puts a finished set of pictures and its model where the game reads them, without baking again.
#   bash blender/intro_put.sh <key> <file beginning> <model.glb> [cast=other.glb] set set ...      KEY sleighFilm: MODELS.sleighFilm = { scene, hullColor, hullOrm, hullNormal, ... }
#   C=4096 colour, N=4096 normal, O=2048 occlusion/roughness/metal: size of the pictures      Q=84: quality of the colour
cd "$(dirname "$0")/.." && k=$1 f=$2 g=$3; shift 3; o=blender/out; T=; X=
for s in "$@"; do
  case $s in *=*) X="$X, ${s%%=*}: '${s#*=}'"; continue;; esac
  ffmpeg -nostdin -v error -y -i $o/$s-color.png ${C:+-vf scale=$C:$C:flags=area} -c:v libwebp -quality ${Q:-84} -preset photo src/models/$f-$s-color.webp || exit 1
  ffmpeg -nostdin -v error -y -i $o/$s-orm.png ${O:+-vf scale=$O:$O:flags=area} -pix_fmt yuvj444p -q:v ${QO:-5} src/models/$f-$s-orm.jpg; ffmpeg -nostdin -v error -y -i $o/$s-normal.png ${N:+-vf scale=$N:$N:flags=area} -pix_fmt yuvj444p -q:v ${QN:-5} src/models/$f-$s-normal.jpg
  T="$T ${s}Color: { file: '$f-$s-color.webp', srgb: true }, ${s}Orm: '$f-$s-orm.jpg', ${s}Normal: '$f-$s-normal.jpg',"
done
cp "$g" src/models/$f.glb
echo "// Made by blender/intro_bake.sh and intro_put.sh. The surfaces: src/intro/surfaces.js
export default { key: '$k', lazy: true, scenes: { scene: '$f.glb'$X }, textures: {$T } }" > src/models/$f.model.js
ls -la src/models/$f.* src/models/$f-*.* | awk '{print $5, $9; s += $5} END {print s, "bytes together"}'
