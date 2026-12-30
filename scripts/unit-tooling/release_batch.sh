#!/usr/bin/env bash
# ONE production release for every lesson published since the last deploy.
# Each production deploy costs 15 Netlify credits (CLAUDE.md, Deploy), so the
# per-lesson scripts stop at the publication commit and this script sends the
# batch: clean tree -> every named slug is published with its manifest ->
# npm run build -> npm run check -> npm run qa -> push -> one
# netlify deploy --prod of the checked dist -> live probes for every slug
# (its card, title, page chunk, manifest chunk, HEAD 200 on both narration
# objects). Every step gates on an exit code or an exact match.
# A card is where the build puts it (src/data/catalog.js,
# scripts/published-scenarios.mjs): the prerendered homepage carries the cards
# of the first FIRST_CARDS published scenarios, and every other card ships in
# its practice area's catalog chunk, which Home loads when a reader asks.
# Usage: bash scripts/unit-tooling/release_batch.sh <slug> [<slug> ...]
#   QA_ARGS="--quick" runs the short QA pass (links and prose) instead of the full one.
set -u
TOOLS="$(cd "$(dirname "$0")" && pwd)"
. "$TOOLS/push_cadence.sh"
cd "$TOOLS/../.." || exit 9
[ "$#" -ge 1 ] || { echo "usage: release_batch.sh <slug> [<slug> ...]"; exit 2; }
NETLIFY_SITE_ID="${NETLIFY_SITE_ID:-3252f082-19e9-4f1c-af54-355fda8ed7cf}"   # algonow-net; never trust .netlify/state.json alone
LOGS="build/ship-logs"; mkdir -p "$LOGS"
fail() { echo "RELEASE FAILED at: $1"; exit 1; }

[ -z "$(git status --porcelain)" ] || fail "the working tree is not clean (commit or remove what is there first)"
[ "$(git rev-parse --abbrev-ref HEAD)" = "main" ] || fail "not on main"
for SLUG in "$@"; do
  node --input-type=module -e "
import { LIVE_SCENARIOS } from './src/data/engineering.js';
process.exit(LIVE_SCENARIOS.some((scenario) => scenario.slug === '$SLUG') ? 0 : 1);" || fail "$SLUG is not published in src/data/engineering.js"
  [ -f "src/data/narration/$SLUG.json" ] || fail "$SLUG has no installed narration manifest"
done

npm run build > "$LOGS/release-build.log" 2>&1; BX=$?
[ $BX -eq 0 ] || { grep -iE "error" "$LOGS/release-build.log" | head -5; fail "build exit $BX"; }
npm run check > "$LOGS/release-check.log" 2>&1; CX=$?
[ $CX -eq 0 ] || { grep -E "FAIL|fail|exceeds|Error" "$LOGS/release-check.log" | head -8; fail "check exit $CX"; }
# shellcheck disable=SC2086
npm run qa -- ${QA_ARGS:-} > "$LOGS/release-qa.log" 2>&1; QX=$?
[ $QX -eq 0 ] || { tail -12 "$LOGS/release-qa.log"; fail "qa exit $QX"; }
# Where each card ships: "home", or the id of the practice area whose catalog chunk carries it.
cardOf() {
  node --input-type=module -e "
import { LIVE_SCENARIOS } from './src/data/engineering.js';
import { FIRST_CARDS } from './src/data/catalog.js';
const place = LIVE_SCENARIOS.findIndex((scenario) => scenario.slug === '$1');
console.log(place < FIRST_CARDS ? 'home' : LIVE_SCENARIOS[place].track);"
}
declare -A CHUNK
for SLUG in "$@"; do
  [ -f "dist/scenarios/$SLUG/index.html" ] || fail "dist has no page for $SLUG"
  WHERE=$(cardOf "$SLUG") || fail "cannot place the card of $SLUG"
  if [ "$WHERE" = "home" ]; then
    grep -q "/scenarios/$SLUG/" dist/index.html || fail "prerendered home does not list $SLUG"
  else
    FILES=$(ls dist/assets/catalog-area-"$WHERE"-*.js 2>/dev/null)
    [ "$(echo "$FILES" | grep -c .)" -eq 1 ] || fail "dist has no single catalog chunk for the $WHERE area"
    grep -q "slug:\"$SLUG\"" "$FILES" || fail "the $WHERE catalog chunk does not carry $SLUG"
    CHUNK[$SLUG]="assets/$(basename "$FILES")"
  fi
done
[ -z "$(git status --porcelain)" ] || fail "the build or the checks changed tracked files"
echo "build 0; check 0; qa 0; every card in place ($# lesson(s))"

PUSH_NOW=1 push_if_due || fail "push"
HEADSHA=$(git rev-parse --short HEAD)
DEP=$(netlify deploy --prod --dir=dist --site "$NETLIFY_SITE_ID" --no-build --message "Batch release: $# lesson(s) ($HEADSHA)" 2>&1); DX=$?   # upload the checked dist as is; never let the CLI rebuild
[ $DX -eq 0 ] || { echo "$DEP" | tail -6; fail "netlify deploy exit $DX"; }
echo "$DEP" | grep -qiE "deploy complete|deploy is live|deployed to production" || { echo "$DEP" | tail -6; fail "netlify deploy did not report completion"; }
echo "deployed $HEADSHA to production (one deploy, 15 credits)"

FAILED=""
for SLUG in "$@"; do
  CARD_OK=""; for i in 1 2 3 4 5 6 7 8 9; do
    if [ -z "${CHUNK[$SLUG]:-}" ]; then
      curl -s -H 'Cache-Control: no-cache' "https://algonow.net/" | grep -q "/scenarios/$SLUG/" && { CARD_OK=1; break; }
    else
      curl -s -H 'Cache-Control: no-cache' "https://algonow.net/${CHUNK[$SLUG]}" | grep -q "slug:\"$SLUG\"" && { CARD_OK=1; break; }
    fi
    sleep 10; done
  [ -n "$CARD_OK" ] || { echo "LIVE FAILED $SLUG: its card is not live after 90 seconds (${CHUNK[$SLUG]:-home})"; FAILED="$FAILED $SLUG"; continue; }
  PAGE=$(curl -s -H 'Cache-Control: no-cache' "https://algonow.net/scenarios/$SLUG/")
  T=$(echo "$PAGE" | grep -o '<title>[^<]*</title>')
  C=$(echo "$PAGE" | grep -o "assets/scenario-$SLUG-[A-Za-z0-9_-]*\.js" | head -1)
  [ -n "$T" ] && [ -n "$C" ] || { echo "LIVE FAILED $SLUG: page has no title or no chunk reference"; FAILED="$FAILED $SLUG"; continue; }
  NARR=$(curl -s "https://algonow.net/$C" | grep -oE "narration-$SLUG-[A-Za-z0-9_-]+\.js" | head -1)
  [ -n "$NARR" ] || { echo "LIVE FAILED $SLUG: page chunk does not reference its narration manifest chunk"; FAILED="$FAILED $SLUG"; continue; }
  MP3=$(curl -s "https://algonow.net/assets/$NARR" | grep -oE "narration/v1/puzzles/$SLUG/[0-9a-f]+/(aoede|algieba)-[0-9a-f]+\.mp3" | sort -u)
  N=$(echo "$MP3" | grep -c mp3)
  [ "$N" -eq 2 ] || { echo "LIVE FAILED $SLUG: manifest chunk has $N narration object paths, expected 2"; FAILED="$FAILED $SLUG"; continue; }
  BAD=""
  for key in $MP3; do code=$(curl -s -o /dev/null -w '%{http_code}' -I "https://d1odatz89tx6pl.cloudfront.net/$key"); [ "$code" = "200" ] || BAD="$BAD $code"; done
  [ -z "$BAD" ] || { echo "LIVE FAILED $SLUG: CDN HEAD returned$BAD"; FAILED="$FAILED $SLUG"; continue; }
  echo "LIVE $SLUG | card on ${CHUNK[$SLUG]:-home} | $T | chunk $C | manifest $NARR | both narration objects 200"
done
[ -z "$FAILED" ] || fail "live probes:$FAILED"
echo "RELEASED $# lesson(s) at $HEADSHA"
