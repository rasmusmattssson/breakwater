#!/bin/bash
# Puts pictures side by side:  bash tools/weapons/sheet.sh out.png columns crop(w:h:x:y or -) width a.png b.png ...   (paths inside shots/weapons)
cd "$(dirname "$0")/../../shots/weapons"; out=$1 c=$2 crop=$3 w=$4; shift 4; n=$#; in=() f="" l="" i=0
[ "$crop" = - ] && k="" || k="crop=$crop,"
for p in "$@"; do in+=(-i "$p"); l="$l[v$i]"; i=$((i+1)); done
if [ $n = 1 ]; then ffmpeg -v error -y "${in[@]}" -vf "${k}scale=$w:-2" "$out"; exit; fi
t=(); i=0; for p in "$@"; do x=$((i % c)) y=$((i / c)); X=0; for ((q=0;q<x;q++)); do X="$X+w0"; done; Y=0; for ((q=0;q<y;q++)); do Y="$Y+h0"; done; t+=("${X}_${Y}"); i=$((i+1)); done
f=""; i=0; for p in "$@"; do f="$f[$i]${k}scale=$w:-2,setsar=1[v$i];"; i=$((i+1)); done
ffmpeg -v error -y "${in[@]}" -filter_complex "$f${l}xstack=inputs=$n:layout=$(IFS='|'; echo "${t[*]}"):fill=0x202020" "$out"
