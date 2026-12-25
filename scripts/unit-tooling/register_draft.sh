#!/usr/bin/env bash
# Register ONE draft lesson and commit the registration: the registry record
# from a JSON file (add_record.py), the scaffolded entry plumbing
# (scaffold-engineering.mjs), and a commit of exactly those three files. The
# record stays a draft, off Home. The push follows push_cadence.sh.
# Usage: bash scripts/unit-tooling/register_draft.sh <record.json>
#   REGISTERED=1 skips add_record.py and the scaffold (already done by hand).
set -u
TOOLS="$(cd "$(dirname "$0")" && pwd)"
. "$TOOLS/commit_trailers.sh"
cd "$TOOLS/../.." || exit 9
RECORD="$1"
fail() { echo "REGISTER FAILED at: $1"; exit 1; }
SLUG=$(python -c "import json,sys; print(json.load(open(sys.argv[1], encoding='utf-8'))['slug'])" "$RECORD") || fail "read slug"
if [ -z "${REGISTERED:-}" ]; then
  python "$TOOLS/add_record.py" "$RECORD" || fail "add_record"
  node scripts/scaffold-engineering.mjs --slug "$SLUG" || fail "scaffold"
fi
AUTHOR=$(node scripts/unit-tooling/author.mjs "$SLUG") || fail "scenario attribution"
[ -f "scenarios/$SLUG/index.html" ] && [ -f "scenarios/$SLUG/main.jsx" ] || fail "entry plumbing missing"
git add src/data/engineering.js "scenarios/$SLUG/index.html" "scenarios/$SLUG/main.jsx" || fail "git add"
git diff --cached --quiet && fail "nothing staged"
git commit -q -F - <<MSG || fail "git commit"
Register draft scenario: $SLUG

Adds the draft registry record for $SLUG to src/data/engineering.js and the
scaffolded entry plumbing (index.html and main.jsx from
scripts/scaffold-engineering.mjs). The record stays a draft (off Home) until
the publication commit that follows its narration release.

Authored by $AUTHOR in the main thread, one lesson at a time.

$(commit_trailers "$AUTHOR")
MSG
. "$TOOLS/push_cadence.sh"
push_if_due || fail "push"
echo "REGISTERED $SLUG $(git rev-parse --short HEAD)"
