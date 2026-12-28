#!/usr/bin/env bash
# One lesson, from draft to its publication commit: the paid generation of its
# two narration tracks (through ship_lesson.sh and its own gates), the play
# time of the default track for the registry, and then the publication itself.
# Stops at the first step that fails, and never retries anything.
# Usage: bash build/tools/ship_one.sh <slug>
set -u
cd /d/domains/algonow.net || exit 9
SLUG="$1"
mkdir -p build/ship-logs
LOG="build/ship-logs/driver-$SLUG.log"
START=$(date +%s)
{
  echo "=== $SLUG started $(date '+%Y-%m-%d %H:%M:%S')"
  [ -z "$(git status --porcelain)" ] || { echo "DRIVER STOP [$SLUG]: the working tree is not clean"; exit 1; }
  GENERATE_ONLY=1 bash scripts/unit-tooling/ship_lesson.sh "$SLUG" 1 > "build/ship-logs/generate-$SLUG.out" 2>&1; GX=$?
  cat "build/ship-logs/generate-$SLUG.out"
  [ $GX -eq 0 ] || { echo "DRIVER STOP [$SLUG]: generation step exit $GX"; exit 1; }
  REL=$(grep -oE "release [0-9a-f]{20}" "build/ship-logs/generate-$SLUG.out" | tail -1 | awk '{print $2}')
  [ -n "$REL" ] || { echo "DRIVER STOP [$SLUG]: no release in the generation output"; exit 1; }
  AOEDE=$(ls build/narration/releases/$SLUG/$REL/aoede-*.mp3 2>/dev/null | head -1)
  [ -n "$AOEDE" ] || { echo "DRIVER STOP [$SLUG]: no Aoede track in release $REL"; exit 1; }
  python build/tools/mp3_minutes.py build/narration/releases/$SLUG/$REL/*.mp3
  LISTEN=$(python -c "
import sys; sys.path.insert(0, 'build/tools')
from mp3_minutes import seconds
total, frames, rates = seconds(sys.argv[1])
print(max(1, round(total / 60 / 1.25)))" "$AOEDE")
  echo "listen minutes (the Aoede track at the default rate of 1.25x, rounded): $LISTEN"
  bash scripts/unit-tooling/ship_lesson.sh "$SLUG" "$LISTEN"; SX=$?
  [ $SX -eq 0 ] || { echo "DRIVER STOP [$SLUG]: ship exit $SX"; exit 1; }
  echo "=== $SLUG done in $(( $(date +%s) - START )) seconds; HEAD $(git rev-parse --short HEAD); ahead $(git rev-list --count origin/main..HEAD)"
} > "$LOG" 2>&1
RC=$?
tail -4 "$LOG"
exit $RC
