#!/bin/bash
# bash blender/shots.sh name [lo]  — clay pictures of the soldier, several at once
cd "$(dirname "$0")/.." ; n=$1; x=$2
b(){ blender -b --factory-startup -P blender/soldier.py -- $x "$@" 2>&1 | grep -i "error\|line \|light model"; }
b name=$n clay=quarter,backq & b name=$n-head clay=leftq,front,side at=0,0,1.60 dist=1.15 res=800x900 & b name=$n-mid clay=front,quarter at=0,0.05,1.12 dist=1.9 res=1000x1000 &
b name=$n-low clay=quarter,backq at=0,0,.42 dist=2.2 res=800x1000 & wait
cd shots/blender
ffmpeg -v error -y -i $n-quarter.png -i $n-backq.png -filter_complex hstack=inputs=2 $n.png
ffmpeg -v error -y -i $n-head-leftq.png -i $n-head-front.png -i $n-head-side.png -filter_complex hstack=inputs=3 $n-head.png
ffmpeg -v error -y -i $n-mid-front.png -i $n-mid-quarter.png -filter_complex hstack=inputs=2 $n-mid.png
ffmpeg -v error -y -i $n-low-quarter.png -i $n-low-backq.png -filter_complex hstack=inputs=2 $n-low.png
