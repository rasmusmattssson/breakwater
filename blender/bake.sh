#!/bin/bash
# Builds a gun in Blender, bakes its maps and puts them where the game reads them, fine and light version.
#   bash tools/turn.sh bash blender/bake.sh smg 2048        1024 while trying things out
#   PUT=1 bash blender/bake.sh smg                          only packs the pictures of the last bake again (QC, QO, QN: quality)
cd "$(dirname "$0")/.." && n=$1; mkdir -p blender/out
p=blender/gun_$n.py; [ -f $p ] || p=blender/prop_$n.py
[ -n "$PUT" ] || { blender -b --factory-startup -P $p -- bake size=${2:-2048} "${@:3}" 2>&1 | grep -E "^\[|rror|line [0-9]" | tee blender/out/$n.log
grep -q "rror" blender/out/$n.log && exit 1; }
C=jpg; case $n in revolver|snowball|firework) C=webp; QN=${QN:-10}; QO=${QO:-10}; SO=${SO:-1200};; esac # the newest guns: their colours as webp, a third of the size; roughness and metal at 1200
for m in color orm normal lite-color lite-orm lite-normal; do q=${QC:-4}; [ ${m#lite-} = orm ] && q=${QO:-9}; [ ${m#lite-} = normal ] && q=${QN:-5}; f=blender/out/$n-$m.png; [ -f $f ] && v=; [ $m = orm ] && [ -n "$SO" ] && v="-vf scale='min($SO,iw)':-1:flags=area"; ffmpeg -nostdin -v error -y -i $f $v -pix_fmt yuvj444p -q:v $q blender/out/$n-$m.jpg && mv blender/out/$n-$m.jpg src/models/; done
[ $C = webp ] && for m in color lite-color; do [ -f blender/out/$n-$m.png ] && ffmpeg -nostdin -v error -y -i blender/out/$n-$m.png -c:v libwebp -quality ${QC:-80} -preset photo src/models/$n-$m.webp && rm -f src/models/$n-$m.jpg; done
for m in $n.glb $n-lite.glb; do [ -f blender/out/$m ] && mv blender/out/$m src/models/; done; ls -la src/models | awk -v n="^$n[-.]" '$9 ~ n {print $5, $9; s += $5} END {print s, "bytes together"}'
# the description the game reads (a new file is seen after the server restarts)
if [ -f src/models/$n-color.$C ]; then l=; t=
  [ -f src/models/$n-lite-color.$C ] && l=", lite: '$n-lite.glb'" && t=",
  liteColor: { file: '$n-lite-color.$C', srgb: true }, liteOrm: '$n-lite-orm.jpg', liteNormal: '$n-lite-normal.jpg'"
  echo "export default { key: '$n', shapes: { view: '$n.glb'$l }, textures: {
  color: { file: '$n-color.$C', srgb: true }, orm: '$n-orm.jpg', normal: '$n-normal.jpg'$t } }" > src/models/$n.model.js
fi
