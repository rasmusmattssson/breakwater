#!/bin/bash
# The whole film as a video file, 1920x1080 with sound:   bash tools/turn.sh bash tools/intro/export.sh [out.mp4]      FPS=30 for a quick draft
# It works from a build of its own, so nobody's edits can disturb it. Three parts side by side, each beginning at a cut; the sound comes from the same code as in the game.
cd "$(dirname "$0")/../.."; OUT=${1:-opening-film.mp4}; T=$(mktemp -d "${TMPDIR:-/tmp}/film-XXXXXX"); export FPS=${FPS:-60}
Q=${Q:-manual=1&intro=0}; CUTS=(${CUTS:-0 14.5 29.5 99})
PORT=${FILM_PORT:-5296}; [ -n "$SITE" ] || { SITE="$T/site"; npx vite build --outDir "$SITE" --emptyOutDir --logLevel error || exit 1; }
node -e 'const h=require("http"),f=require("fs"),b=f.readFileSync(process.argv[1]+"/index.html");h.createServer((q,r)=>{if(q.url.split("?")[0]==="/"){r.setHeader("content-type","text/html");r.end(b)}else{r.statusCode=q.url.includes("favicon")?204:404;r.end()}}).listen(+process.argv[2])' "$SITE" $PORT & H=$!; trap 'kill $H' EXIT
ONLY=1 node tools/intro/sound.mjs "$T/sound.wav" > "$T/sound.log" & W=$!
P=(); for i in 0 1 2; do A=${CUTS[$i]} B=${CUTS[$((i + 1))]} OUT="$T/$i.mp4" node tools/shot.mjs --port $PORT --size 1920x1080 --query "$Q" --script tools/intro/export.mjs 2>&1 | grep -v 'page info' & P+=($!); echo "file '$T/$i.mp4'" >> "$T/list"; done
wait $W "${P[@]}"; head -1 "$T/sound.log"
ffmpeg -nostdin -y -loglevel error -f concat -safe 0 -i "$T/list" -i "$T/sound.wav" -map 0:v -map 1:a -c:v copy -af volume=0.72 -c:a aac -b:a 320k -shortest -movflags +faststart "$T/film.mp4" && mv "$T/film.mp4" "$OUT" && ffprobe -v error -show_entries stream=codec_name,width,height,r_frame_rate,duration -of compact "$OUT" && ls -la "$OUT"
rm -rf "$T"
