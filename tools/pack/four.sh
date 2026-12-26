#!/bin/bash
# Makes both sides of a picture a multiple of 4, so that it can be squeezed on the graphics card. The missing columns and rows are repeated from the edge; nothing is stretched.
#   bash tools/pack/four.sh from.jpg to.jpg      (JPG or PNG; from the untouched original, never over itself)
set -e
[ $# = 2 ] || { echo "Give two files: bash tools/pack/four.sh from.jpg to.jpg"; exit 1; }
command -v ffmpeg > /dev/null && command -v ffprobe > /dev/null || { echo "This needs ffmpeg, which is not installed here."; exit 1; }
if [ ! -f "$1" ]; then
  echo "There is no picture at $1."
  case "$1" in originals/*|*/originals/*) echo "The folder originals/ holds the untouched pictures and is not part of the public copy of the game. You do not need it to play or to build. To change a picture, start from your own file, or from the one in src/models/ (it loses a little each time it is saved again).";; esac
  exit 1
fi
[ "$1" != "$2" ] || { echo "from and to must differ"; exit 1; }
IFS=, read -r w h f <<< "$(ffprobe -v error -select_streams v:0 -show_entries stream=width,height,pix_fmt -of csv=p=0 "$1")"; [ "$w" ] || { echo "cannot read $1"; exit 1; }; r=$(((4 - w % 4) % 4)); b=$(((4 - h % 4) % 4))
[ $r$b = 00 ] && { cp "$1" "$2"; echo "$w x $h is fine as it is"; exit; }
ffmpeg -v error -y -i "$1" -vf "pad=$((w + r)):$((h + b)):0:0,fillborders=right=$r:bottom=$b:mode=smear" -pix_fmt "$f" -q:v 3 "$2"; echo "$w x $h -> $((w + r)) x $((h + b))"
