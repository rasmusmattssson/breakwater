#!/bin/bash
# Before and after on one picture: every gun at the same two moments of the stride.   Needs shots/sprint/before/<gun>-run-before.jpg and shots/sprint/<gun>-run.jpg
cd "$(dirname "$0")/../../shots/sprint"; T=$(mktemp -d "${TMPDIR:-/tmp}/compare-XXXXXX"); n=0; in=(); lay=
for g in ar smg shotgun sniper pistol; do
  c=0; for f in before/$g-run-before.jpg $g-run.jpg; do for cell in 0:270 960:540; do
    ffmpeg -v error -y -i "$f" -vf "crop=480:250:${cell%%:*}:$((${cell##*:} + 20)),scale=460:-2" "$T/$n.png"; in+=(-i "$T/$n.png"); lay="$lay|$((c * 460))_$(( (n / 4) * 240 ))"; c=$((c + 1)); n=$((n + 1)); done; done
done
ffmpeg -v error -y "${in[@]}" -filter_complex "$(for i in $(seq 0 $((n - 1))); do printf '[%d]' $i; done)xstack=inputs=$n:layout=${lay#|}" -q:v 3 before-after-guns.jpg; rm -rf "$T"; echo "saved shots/sprint/before-after-guns.jpg"
