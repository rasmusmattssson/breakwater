#!/bin/sh
# tile.sh out.png a b c d: four pictures on one sheet
cd "$(dirname "$0")/../../shots/world"; o=$1; shift
ffmpeg -loglevel error -y -i $1.png -i $2.png -i $3.png -i $4.png -filter_complex "[0]scale=1000:-1[a];[1]scale=1000:-1[b];[2]scale=1000:-1[c];[3]scale=1000:-1[d];[a][b]hstack[x];[c][d]hstack[y];[x][y]vstack" $o
