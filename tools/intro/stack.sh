#!/bin/bash
# Stacks sheets of several shots into one picture.   bash tools/intro/stack.sh out "a b c"
cd "$(dirname "$0")/../../shots/intro"; A=(); F=""; n=0; for s in $2; do A+=(-i shot-$s.png); F="$F[$n:v]scale=${W:-1900}:-2[v$n];"; n=$((n+1)); done; for i in $(seq 0 $((n-1))); do F="$F[v$i]"; done
[ $n = 1 ] && cp shot-$2.png $1.png || ffmpeg -nostdin -loglevel error -y "${A[@]}" -filter_complex "${F}vstack=$n" $1.png
