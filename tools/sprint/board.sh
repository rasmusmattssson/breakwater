#!/bin/bash
# One transition, several guns under each other, 12 moments each.   bash tools/sprint/board.sh stop ar,shotgun,sniper [seconds between moments]
cd "$(dirname "$0")/../.."; v=$1; guns=$2; name=shots/sprint/board-$v-$(echo $guns | tr -d ,).jpg; a=(); f=""; i=0
for g in $(echo $guns | tr , ' '); do (GUN=$g V=$v TAG=-b N=12 COLS=6 W=320 ${3:+env DT=$3} bash tools/sprint/run.sh > /dev/null) & a+=(-i shots/sprint/$g-$v-b.jpg); f+="[$i:v]"; i=$((i+1)); done; wait
ffmpeg -loglevel error -y "${a[@]}" -filter_complex "${f}vstack=inputs=$i" -q:v 3 $name && echo saved $name; for g in $(echo $guns | tr , ' '); do rm -f shots/sprint/$g-$v-b.jpg; done
