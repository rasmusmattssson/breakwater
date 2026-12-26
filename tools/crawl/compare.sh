#!/bin/bash
# Three strips under each other, the same time between the pictures: the crawl in the film, the crawl in the game, and how low a soldier could go before (crouched).
#   PORT=5229 bash tools/crawl/compare.sh     OLD=5230: a dev server on the copy from before; without it the crouched walk of today is shown
cd "$(dirname "$0")/../.."; P=${PORT:-5229}; O=$(mktemp -d "${TMPDIR:-/tmp}/crawl-XXXXXX"); mkdir -p "$O/film"; Q="auto=1&manual=1&bots=7&god=1&seed=7"
FROM=0 TO=1.05 N=8 COLS=4 W=1920 VIEWS=right OUT="$O/film" node tools/shot.mjs --port $P --size 960x600 --query "only=intro,soldiers,weapons&manual=1&intro=0" --script tools/intro/crawl.mjs > "$O/film.log" 2>&1 # 1.25 pulls a second, as in the film
AT=-6,0,6,0 N=8 DT=0.12 CASE=crawl OUT="$O/now" node tools/shot.mjs --port $P --query "stub=world&only=soldiers,weapons,fx&$Q" --size 960x540 --script tools/crawl/body.mjs > "$O/now.log" 2>&1
AT=-6,0,6,0 N=8 DT=0.12 CASE=crouchwalk OUT="$O/old" node tools/shot.mjs --port ${OLD:-$P} --query "stub=world&only=soldiers,weapons,fx&$Q" --size 960x540 --script tools/crawl/body.mjs > "$O/old.log" 2>&1
L() { echo "drawtext=text='$1':x=10:y=h-34:fontsize=26:fontcolor=white:box=1:boxcolor=black@0.6:boxborderw=6"; }
ffmpeg -nostdin -v error -y -i "$O/film/crawl-right.png" -i "$O/now-crawl-side.jpg" -i "$O/old-crouchwalk-side.jpg" -filter_complex "[0]scale=1920:600,$(L 'the film')[a];[1]scale=1920:600,$(L 'the game now')[b];[2]scale=1920:600,$(L 'before, as low as it went')[c];[a][b][c]vstack=3" -q:v 3 shots/crawl/compare.jpg && echo saved shots/crawl/compare.jpg || cat "$O"/*.log
