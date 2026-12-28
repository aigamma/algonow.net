#!/usr/bin/env bash
# Bring the scratch lessons named in a list file into the repository one after
# another, and stop at the first one that fails. One line for each lesson goes
# to build/ship-logs/integrate-summary.log.
# Usage: bash build/tools/integrate_many.sh <list file>   (lines: number|slug|mutations.json|commit title)
set -u
cd /d/domains/algonow.net || exit 9
SUMMARY="build/ship-logs/integrate-summary.log"
while IFS='|' read -r N SLUG MUT TITLE; do
  [ -n "$N" ] || continue
  T0=$(date +%s)
  bash build/tools/integrate_scratch.sh "$N" "$SLUG" "$MUT" "$TITLE" > "build/ship-logs/integrate-$SLUG.out" 2>&1; RC=$?
  if [ $RC -ne 0 ]; then
    echo "$(date '+%H:%M:%S') FAILED $SLUG after $(( $(date +%s) - T0 )) s: $(grep -E "FAILED" "build/ship-logs/integrate-$SLUG.out" | tail -1)" | tee -a "$SUMMARY"
    exit 1
  fi
  echo "$(date '+%H:%M:%S') INTEGRATED $SLUG | $(( $(date +%s) - T0 )) s | HEAD $(git rev-parse --short HEAD) | ahead $(git rev-list --count origin/main..HEAD)" | tee -a "$SUMMARY"
done < "$1"
echo "$(date '+%H:%M:%S') INTEGRATION DONE" | tee -a "$SUMMARY"
