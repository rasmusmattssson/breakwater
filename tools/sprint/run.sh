#!/bin/bash
# GUN=ar V=run,stop bash tools/sprint/run.sh      sheets of the gun in your hands (see sheets.mjs)
cd "$(dirname "$0")/../.."; node tools/shot.mjs --port ${PORT:-5212} ${SIZE:+--size $SIZE} --query "${Q:-only=weapons&auto=1&manual=1&bots=0&god=1}" --script tools/sprint/sheets.mjs | grep -vE 'page info|^lane'
