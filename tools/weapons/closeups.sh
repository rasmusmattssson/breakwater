#!/bin/bash
# Close-ups of every gun at about 20 cm, from fixed places, so two rounds can be compared:  bash tools/weapons/closeups.sh <folder inside shots/weapons>
cd "$(dirname "$0")/../.."; o=shots/weapons/${1:-close}; mkdir -p "$o"
one(){ GUN=$1 VIEW="$2" bash tools/weapons/fp.sh studio > /dev/null; mv shots/weapons/studio-$1-at*.png "$o/"; }
one smg "at:0,0.02,0.16,0.10,-1,0.25,0.25 at:0,-0.03,0.03,0.10,-1,0.2,0.2 at:0,0.03,-0.03,0.10,-1,0.35,-0.2 at:0,0.04,0.02,0.12,-0.5,1,-0.5" &
one shotgun "at:0,-0.02,-0.12,0.11,-1,0.2,0.1 at:0,0,0.06,0.10,-1,0.25,0.2 at:0,0.04,0.42,0.14,-1,0.35,0.3" & wait
one pistol "at:0,0,0.06,0.075,-1,0.2,0.2 at:0,0.02,-0.02,0.08,-1,0.4,-0.6 at:0,-0.03,-0.02,0.08,-1,0.3,-0.4" &
one sniper "at:0,0.0,0.05,0.12,-1,0.2,0.2 at:0,0.03,0.3,0.12,-1,0.3,0.2 at:0,0.07,-0.02,0.12,-1,0.4,-0.3" & wait
one ar "at:0,0.01,0.03,0.11,-1,0.2,0.2 at:0,0.03,0.3,0.11,-1,0.3,0.2 at:0,-0.05,0.06,0.12,-1,0.2,0.3" &
one grenade "at:0,0.02,0,0.06,-0.5,0.4,1 at:0,0.035,0,0.035,0.6,0.5,1" &
one knife "at:0.08,0,0,0.08,0.1,0.4,1 at:-0.03,0,0,0.09,0.1,0.4,1" & wait
ls "$o" | wc -l
