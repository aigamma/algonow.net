"""Exploration for lesson 166: check the count of a day against the same weekday, and not against yesterday.
A seeded year of daily counts with a weekly shape, growth, noise, holidays, and days that lose records."""
import random, statistics

BASE = [1150, 1080, 1040, 1010, 950, 380, 300]      # Monday first

def year(seed, days=364, growth=0.0008, noise=0.07, holidays=8, incidents=24):
    rng = random.Random(seed)
    counts, kind = [], []
    weekdays = [d for d in range(28, days) if d % 7 < 5]
    off = set(rng.sample(weekdays, holidays))
    lost = set(rng.sample([d for d in range(28, days) if d not in off], incidents))
    for d in range(days):
        value = BASE[d % 7] * (1 + growth) ** d * rng.lognormvariate(0, noise)
        what = "plain"
        if d in off:
            value *= 0.45; what = "holiday"
        if d in lost:
            value *= rng.uniform(0.35, 0.60); what = "incident"
        counts.append(round(value)); kind.append(what)
    return counts, kind

def yesterday(counts, d): return counts[d - 1]
def week_mean(counts, d): return statistics.mean(counts[d - 7:d])
def last_week(counts, d): return counts[d - 7]
def same_median(n):
    return lambda counts, d: statistics.median(counts[d - 7 * n:d:7])
def same_mean(n):
    return lambda counts, d: statistics.mean(counts[d - 7 * n:d:7])

def judged(counts, kind, base, share=0.7, first=28):
    out = {"caught": 0, "false": 0, "holiday": 0}
    for d in range(first, len(counts)):
        if counts[d] < share * base(counts, d):
            out["caught" if kind[d] == "incident" else ("holiday" if kind[d] == "holiday" else "false")] += 1
    return out

for seed in (16601, 16602, 16603):
    counts, kind = year(seed)
    print("seed", seed, "incidents", kind.count("incident"), "holidays", kind.count("holiday"), "days judged", len(counts) - 28)
    for name, base in (("yesterday", yesterday), ("mean of 7 days", week_mean), ("same weekday last week", last_week), ("median of 4 same weekdays", same_median(4)), ("mean of 4 same weekdays", same_mean(4)), ("median of 3", same_median(3)), ("median of 8", same_median(8))):
        row = [f"{share}: {judged(counts, kind, base, share)}" for share in (0.6, 0.7, 0.8)]
        print(f"  {name:<28}", " | ".join(row))
