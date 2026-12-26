#!/bin/bash
# Waits for its turn, then runs a heavy command (Blender, film frames, frame-rate tests), so several sessions do not overload the Mac.
#   bash tools/turn.sh bash blender/bake.sh ar 2048        three may run at once, first come first served (SLOTS=1: wait until slot 1 is free)
# When memory is short only one runs. Inside the queue `blender` is tools/bin/blender: every single Blender waits its turn too, also when a
# script starts several at once with &.
[ -z "$QUEUE" ] && [ -n "$BREAKWATER_TURN" ] && exec "$@" # already in the queue: a second wait could lock it
D="${TMPDIR:-/tmp}/breakwater-${QUEUE:-turns}"; mkdir -p "$D"; said=; L=
[ -z "$QUEUE" ] && export BREAKWATER_TURN=1 PATH="$(cd "$(dirname "$0")/bin" && pwd):$PATH"
Q="$D/q.$(date +%s).$$"; : > "$Q"
trap 'rm -f "$Q"; [ -n "$L" ] && rm -rf "$L"' EXIT; trap 'exit 130' INT TERM HUP
# Short: macOS says so (1 is normal), or more than 7 GB lies in swap while less than half of the memory is free (old swap stays there long after
# the memory is free again), or more than 14 GB lies in swap. macOS alone is too optimistic: it said normal at 16 GB.
tight() {
  local s="${SWAP:-$(sysctl -n vm.swapusage | sed 's/.*used = \([0-9]*\).*/\1/')}"
  [ "${PRESSURE:-$(sysctl -n kern.memorystatus_vm_pressure_level)}" != 1 ] || [ "$s" -gt 14000 ] || { [ "$s" -gt 7000 ] && [ "${FREE:-$(sysctl -n kern.memorystatus_level)}" -lt 50 ]; }
}
while :; do
  first=; for q in $(ls "$D" | grep '^q\.' | sort -t. -k2,2n -k3,3n); do kill -0 "${q##*.}" 2>/dev/null && { first=$q; break; }; rm -f "$D/$q"; done
  if [ "$D/$first" = "$Q" ]; then
    n=${SLOTS:-3}; busy=0; for i in $(seq 1 "$n"); do S="$D/slot$i"; p=$(cat "$S/pid" 2>/dev/null); [ -n "$p" ] && if kill -0 "$p" 2>/dev/null; then busy=1; else rm -rf "$S"; fi; done
    if [ $busy = 0 ] || ! tight; then for i in $(seq 1 "$n"); do S="$D/slot$i"
      if mkdir "$S" 2>/dev/null; then L=$S; echo $$ > "$L/pid"; rm -f "$Q"; "$@"; exit $?; fi
    done; fi
  fi
  [ -z "$said" ] && said=1 && echo "[turn] waiting${QUEUE:+ for $QUEUE}, $(ls "$D" | grep -c '^q\.') in line" >&2; sleep 1
done
