#!/bin/bash
# Runs several picture scripts side by side, at most 5 browsers at once.  usage: tools/fx/all.sh "PART=air wide" "SURF=metal impacts" ...
Q="${Q:-only=fx&auto=1&manual=1&bots=0&god=1}"
printf '%s\n' "$@" | xargs -P 5 -I{} bash -c 'set -- {}; s="${@: -1}"; env "${@:1:$#-1}" node tools/shot.mjs --port 5186 --query "'"$Q"'" --script tools/fx/$s.mjs 2>&1 | grep -v "\[boot\]"'
