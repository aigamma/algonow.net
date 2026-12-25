#!/usr/bin/env bash
# The push cadence, in one place. Owner instruction, 2026-12-25: "Only push
# every 20 commits." A script that has just committed sources this file and
# calls push_if_due; it pushes only when PUSH_EVERY (default 20) commits have
# accumulated ahead of origin/main, or when PUSH_NOW=1 is set (the last push
# of a session). Every push is verified HEAD==origin.
push_if_due() {
  local every="${PUSH_EVERY:-20}" ahead
  ahead=$(git rev-list --count origin/main..HEAD) || return 1
  if [ "$ahead" -ge "$every" ] || [ -n "${PUSH_NOW:-}" ]; then
    git push -q origin main 2>&1 | grep -v "^warning" | tail -1
    [ "$(git rev-parse HEAD)" = "$(git rev-parse origin/main)" ] || { echo "push: HEAD != origin/main"; return 1; }
    echo "pushed $ahead commit(s): HEAD $(git rev-parse --short HEAD) == origin/main"
  else
    echo "not pushed: $ahead commit(s) ahead of origin/main, the push goes out at $every"
  fi
}
