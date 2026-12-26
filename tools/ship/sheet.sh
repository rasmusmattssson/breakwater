#!/bin/bash
# Puts pictures of one tag side by side:   bash tools/ship/sheet.sh out.png columns width tag name name ...
o=$1; c=$2; w=$3; t=$4; shift 4; a=(); f=; n=0
for x in "$@"; do a+=(-i "shots/ship/$t-$x.png"); f+="[$n]scale=$w:-1[s$n];"; n=$((n+1)); done
l=; h=$((w*9/16)); for i in $(seq 0 $((n-1))); do f+="[s$i]"; l+="$((i%c*w))_$((i/c*h))|"; done
ffmpeg -nostdin -v error -y "${a[@]}" -filter_complex "${f}xstack=inputs=$n:layout=${l%|}:fill=black" -frames:v 1 "$o"
