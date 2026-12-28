#!/usr/bin/env bash
# Publish the lessons named on the command line one after another, and stop at
# the first one that fails. One line for each lesson goes to
# build/ship-logs/batch-summary.log.
# Usage: bash build/tools/ship_many.sh <slug> [<slug> ...]
set -u
cd /d/domains/algonow.net || exit 9
SUMMARY="build/ship-logs/batch-summary.log"
for SLUG in "$@"; do
  aws sts get-caller-identity --region us-east-2 >/dev/null 2>&1 || { echo "$(date '+%H:%M:%S') STOP before $SLUG: the privileged AWS session is not valid" | tee -a "$SUMMARY"; exit 2; }
  T0=$(date +%s)
  bash build/tools/ship_one.sh "$SLUG" > "build/ship-logs/one-$SLUG.out" 2>&1; RC=$?
  SPENT=$(grep -oE "SHIP-LESSON DONE $SLUG \([0-9.]+ usd" "build/ship-logs/driver-$SLUG.log" | grep -oE "[0-9.]+ usd" | head -1)
  LISTEN=$(grep -oE "rounded\): [0-9]+" "build/ship-logs/driver-$SLUG.log" | grep -oE "[0-9]+$" | head -1)
  if [ $RC -ne 0 ]; then
    echo "$(date '+%H:%M:%S') FAILED $SLUG after $(( $(date +%s) - T0 )) s: $(grep -E "FAILED|STOP" "build/ship-logs/driver-$SLUG.log" | tail -1)" | tee -a "$SUMMARY"
    exit 1
  fi
  echo "$(date '+%H:%M:%S') PUBLISHED $SLUG | ${SPENT:-?} | listen ${LISTEN:-?} min | $(( $(date +%s) - T0 )) s | HEAD $(git rev-parse --short HEAD) | ahead $(git rev-list --count origin/main..HEAD)" | tee -a "$SUMMARY"
done
echo "$(date '+%H:%M:%S') BATCH DONE: $# lesson(s)" | tee -a "$SUMMARY"
