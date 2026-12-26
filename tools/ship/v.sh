#!/bin/bash
# Pictures of the ship from named places and one sheet of them, up to three browsers at a time.   bash tools/ship/v.sh tag hull,wall,bulwark [columns] [width]
cd "$(dirname "$0")/../.."; T=$1; L=($(echo $2 | tr ',' ' ')); n=${#L[@]}; j=$(( n > 6 ? 3 : n > 3 ? 2 : 1 )); d=$(mktemp -d)
for ((i=0;i<j;i++)); do p=(); for ((k=i;k<n;k+=j)); do p+=(${L[$k]}); done; o=$(IFS=,; echo "${p[*]}"); (TAG=$T ONLY=$o PART=$i node tools/shot.mjs --port ${PORT:-5224} --query "auto=1&manual=1&god=1&bots=0&seed=7${Q:-}" --script tools/ship/look.mjs > $d/$i 2>&1) & done; wait
grep -hE "ship\]|world\]|rror|THREE|ERR" $d/0 | cut -c1-560; cat $d/* | grep -E "M [0-9]+"; for ((i=1;i<j;i++)); do grep -hE "rror|ERR" $d/$i | head -5; done
bash tools/ship/sheet.sh "$SHEET" ${3:-2} ${4:-960} $T ${L[@]}
