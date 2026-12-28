import sys
sys.path.insert(0, '.')
from explore134 import plan, overlapping, tally
from slot_back.solution import as_shipped, by_the_rule
requests = plan(13401)
bad = [place + 1 for place, (arrive, lasts, fate) in enumerate(requests) if fate != "answer"]
print("requests whose call fails or is cancelled, first 30:", bad[:30])
for limit in (4, 8, 16):
    outcomes, taken, most, running = overlapping(as_shipped, requests, limit)
    admitted_bad = [place + 1 for place, outcome in enumerate(outcomes) if outcome in ("failed", "cancelled")]
    last_ok = max(place + 1 for place, outcome in enumerate(outcomes) if outcome != "refused")
    print(limit, "admitted calls that failed:", admitted_bad, "last request not refused:", last_ok, outcomes[last_ok - 1], requests[last_ok - 1])
    print("   outcomes 1215..1232:", outcomes[1214:1232])
