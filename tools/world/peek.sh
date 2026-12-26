#!/bin/sh
# PEEK="name:x,y,z:x,y,z:fov" sh tools/world/peek.sh
Q="only=world&auto=1&manual=1&god=1&bots=0"
node tools/shot.mjs --port ${PORT:-5211} --query "$Q" --script tools/world/peek.mjs "$@"
