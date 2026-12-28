"""Second exploration for lesson 166: several seeds, more noise, and incidents that come back on the same weekday."""
import random, statistics

BASE = [1150, 1080, 1040, 1010, 950, 380, 300]      # Monday first
FIRST = 56

def year(seed, days=420, growth=0.0008, noise=0.07, holidays=8, incidents=24, repeats=0):
    rng = random.Random(seed)
    weekdays = [d for d in range(FIRST, days) if d % 7 < 5]
    off = set(rng.sample(weekdays, holidays))
    free = [d for d in range(FIRST, days) if d not in off]
    lost = set(rng.sample(free, incidents))
    for _ in range(repeats):
        start = rng.choice([d for d in range(FIRST, days - 21) if d not in off])
        lost |= {start, start + 7, start + 14}
    lost -= off
    counts, kind = [], []
    for d in range(days):
        value = BASE[d % 7] * (1 + growth) ** d * rng.lognormvariate(0, noise)
        what = "plain"
        if d in off:
            value *= 0.45; what = "holiday"
        if d in lost:
            value *= rng.uniform(0.35, 0.60); what = "incident"
        counts.append(round(value)); kind.append(what)
    return counts, kind

RULES = (("yesterday", lambda c, d: c[d - 1]), ("mean of 7 days", lambda c, d: statistics.mean(c[d - 7:d])), ("same weekday last week", lambda c, d: c[d - 7]),
         ("median of 4 same weekdays", lambda c, d: statistics.median(c[d - 28:d:7])), ("mean of 4 same weekdays", lambda c, d: statistics.mean(c[d - 28:d:7])),
         ("median of 3", lambda c, d: statistics.median(c[d - 21:d:7])), ("median of 5", lambda c, d: statistics.median(c[d - 35:d:7])), ("median of 8", lambda c, d: statistics.median(c[d - 56:d:7])),
         ("largest of 4", lambda c, d: max(c[d - 28:d:7])))

def judged(counts, kind, base, share=0.7):
    out = {"caught": 0, "false": 0, "holiday": 0}
    for d in range(FIRST, len(counts)):
        if counts[d] < share * base(counts, d):
            out["caught" if kind[d] == "incident" else ("holiday" if kind[d] == "holiday" else "false")] += 1
    return out

for label, kw in (("plain", {}), ("noise 0.12", {"noise": 0.12}), ("8 incidents that come back for three weeks", {"incidents": 0, "repeats": 8}), ("growth 0.3% a day", {"growth": 0.003})):
    totals = {name: {"caught": 0, "false": 0, "holiday": 0} for name, _ in RULES}
    incidents = holidays = 0
    for seed in range(16601, 16611):
        counts, kind = year(seed, **kw)
        incidents += kind.count("incident"); holidays += kind.count("holiday")
        for name, base in RULES:
            found = judged(counts, kind, base)
            for key, value in found.items():
                totals[name][key] += value
    print(label, "| ten years:", incidents, "incidents,", holidays, "holidays,", 10 * (420 - FIRST), "days judged")
    for name, found in totals.items():
        print(f"  {name:<28} caught {found['caught']:>4}  false alarms {found['false']:>5}  holidays flagged {found['holiday']:>3}")
