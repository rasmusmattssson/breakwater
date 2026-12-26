#!/bin/bash
# Two rounds of close-ups side by side, one sheet per gun:  bash tools/weapons/closesheets.sh round1 round2
cd "$(dirname "$0")/../.."
pair(){ local out=$1 g list=(); shift; for g in "$@"; do list+=("$A/studio-$g.png" "$B/studio-$g.png"); done; bash tools/weapons/sheet.sh "$out" 2 - 1000 "${list[@]}"; }
A=$1; B=$2
pair close-smg.png smg-at0 smg-at1 smg-at2; pair close-shotgun.png shotgun-at0 shotgun-at1; pair close-sniper.png sniper-at0 sniper-at1
pair close-pistol.png pistol-at0 pistol-at1; pair close-ar.png ar-at0 ar-at1; pair close-grenade-knife.png grenade-at0 knife-at0
