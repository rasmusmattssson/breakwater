#!/bin/bash
# Waveform over spectrogram for a row of sounds made by sounds.mjs.  usage: tools/fx/sheet.sh out.png "gun.ar#0" "gun.smg#0" ...   (SEC=0.4 fixes the length)
P="$(node -p "os.tmpdir()")/breakwater-pcm"; OUT=$1; shift; T=$(mktemp -d); i=0; W=${W:-420}
for n in "$@"; do
  f=$(ls "$P/$n@"*.f32); b=${f##*@}; sr=${b%x*}; c=${b##*x}; c=${c%.f32}; cut="${SEC:+,apad=whole_dur=$SEC,atrim=0:$SEC}"
  ffmpeg -y -loglevel error -f f32le -ar $sr -ac $c -i "$f" -filter_complex "[0:a]pan=mono|c0=c0,aresample=48000$cut,asplit[a][b];[a]showwavespic=s=${W}x150:colors=0x7fd0ff:scale=lin:filter=peak[w];[b]showspectrumpic=s=${W}x260:legend=0:scale=log:fscale=log:drange=70:color=magma:start=40:stop=16000[s];[w][s]vstack,pad=iw+6:ih:3:0:0x303030" -frames:v 1 "$T/$(printf %02d $i).png" & i=$((i+1))
done; wait
ffmpeg -y -loglevel error -pattern_type glob -i "$T/*.png" -filter_complex "tile=${COLS:-$i}x$(( (i + ${COLS:-$i} - 1) / ${COLS:-$i} ))" -frames:v 1 "$OUT"; rm -r "$T"; echo "saved $OUT"
