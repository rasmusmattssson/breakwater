#!/bin/bash
# Sheets of several shots, three at a time.   bash tools/intro/shots.sh "breach gallop santa" [N] [COLS]
# The pictures are only looked at, so three browsers side by side do no harm.
cd "$(dirname "$0")/../.."; for f in src/intro/*.js; do node --check $f || exit 1; [ "$(curl -s -o /dev/null -w %{http_code} localhost:${PORT:-5216}/$f)" = 200 ] || { echo "$f does not load"; exit 1; }; done; N=${2:-8}; C=${3:-4}
echo "$1" | tr ' ' '\n' | grep . | xargs -P 3 -I{} sh -c "SHOT={} N=$N COLS=$C W=${W:-560} node tools/shot.mjs --port ${PORT:-5216} --size 1290x540 --query 'only=intro,soldiers,weapons&manual=1&intro=0' --script tools/intro/frames.mjs 2>&1 | grep -v 'page info' | sed 's/^/{}: /'"
