#!/usr/bin/env bash
# Bring ONE lesson that was authored and tested in the scratch mirror into the
# repository: register its draft record when it is not registered, copy its
# files, write scenario.json, run the narration plan and the mutation check
# here, and hand over to integrate_lesson.sh, which runs the remaining gates
# and commits. Never beside another integrate or a ship.
# Usage: integrate_scratch.sh <proto number> <slug> <mutations.json> "<commit title>"
set -u
cd /d/domains/algonow.net || exit 9
SP="C:/Users/eric/AppData/Local/Temp/claude/s/827649917190/scratchpad"
N="$1"; SLUG="$2"; MUT="$3"; TITLE="$4"
fail() { echo "SCRATCH INTEGRATE FAILED [$SLUG] at: $1"; exit 1; }
[ -z "$(git status --porcelain)" ] || fail "the working tree is not clean"
SRC="$SP/proto$N/repo"
[ -d "$SRC/scenarios/$SLUG/python" ] && [ -f "$MUT" ] || fail "scratch lesson or mutation list is missing"
if ! node -e "import('./src/data/engineering.js').then(m => process.exit(m.SCENARIOS.some(s => s.slug === '$SLUG' && s.status === 'draft') ? 0 : 1))"; then
  python "$SP/proto$N/record$N.py" > /dev/null || fail "record script"
  bash scripts/unit-tooling/register_draft.sh "build/records/$SLUG.json" || fail "register"
fi
[ -f "scenarios/$SLUG/index.html" ] && [ -f "scenarios/$SLUG/main.jsx" ] || fail "entry plumbing is missing"
for part in content.jsx python visuals; do
  rm -rf "scenarios/$SLUG/$part"
  cp -r "$SRC/scenarios/$SLUG/$part" "scenarios/$SLUG/$part" || fail "copy $part"
done
find "scenarios/$SLUG" -name __pycache__ -type d -prune -exec rm -rf {} +
cp "$SRC/src/content/$SLUG.narration.js" "src/content/$SLUG.narration.js" || fail "copy narration"
cp "$SRC/tests/$SLUG-viz.test.mjs" "tests/$SLUG-viz.test.mjs" || fail "copy figure test"
python "$SP/proto$N/make_scenario.py" || fail "make_scenario"
node scripts/narration/generate-puzzle-narration.mjs --slug "$SLUG" > "build/narration-plan-$SLUG.log" 2>&1 || { tail -20 "build/narration-plan-$SLUG.log"; fail "narration plan"; }
echo "narration plan: $(grep -oE '"(characters|total_characters|estimated_usd|pending_usd)": *[0-9.]+' "build/narration-plan-$SLUG.log" | head -3 | tr '\n' ' ')"
python -u scripts/unit-tooling/mutation_check.py "$SLUG" "$MUT" --timeout 240 > "build/mutation-$SLUG.log" 2>&1
tail -2 "build/mutation-$SLUG.log"
grep -q " 0 survived, 0 hung" "build/mutation-$SLUG.log" || fail "mutation check"
[ -z "$(git status --porcelain -- "scenarios/$SLUG/python/src")" ] || git status --porcelain -- "scenarios/$SLUG/python/src" | grep -q "^??" || fail "the mutation check left a tracked lesson file changed"
bash scripts/unit-tooling/integrate_lesson.sh "$SLUG" "$TITLE" || fail "integrate"
echo "SCRATCH INTEGRATE DONE $SLUG $(git rev-parse --short HEAD); ahead $(git rev-list --count origin/main..HEAD)"
