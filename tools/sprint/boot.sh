#!/bin/bash
# Quick test after an edit: do the weapons load, and does a run with a shot go through without an error?
cd "$(dirname "$0")/../.."; GUN=ar CASE=run,fire bash tools/sprint/numbers.sh 2>&1 | grep -iE "error|failed|not defined" && { echo "BROKEN"; exit 1; }; echo "weapons load"
