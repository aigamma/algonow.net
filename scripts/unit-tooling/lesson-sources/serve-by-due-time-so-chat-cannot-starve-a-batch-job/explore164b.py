"""Exploration for lesson 164, second world: a base load of three quarters and a burst of ten minutes."""
import statistics, sys
sys.path.insert(0, '.')
from explore164 import LEVEL, traffic, served

def report(name, result, burst=(1200, 1800)):
    row = []
    for kind in LEVEL:
        waits = sorted(wait for request, wait in result if request[1] == kind)
        inside = sorted(wait for request, wait in result if request[1] == kind and burst[0] <= request[0] < burst[1])
        row.append(f"{kind} n {len(waits):>4} mean {statistics.mean(waits):>6.1f} p95 {waits[int(0.95 * len(waits))]:>6.1f} max {waits[-1]:>6.1f} | in burst mean {statistics.mean(inside):>6.1f} max {inside[-1]:>6.1f}")
    print(f"  {name:<20}", " || ".join(row))

for seed in (16401, 16402):
    for factor in (1.6, 1.9):
        requests = traffic(seed, rates=(("chat", 0.50, 1.0), ("embed", 0.15, 1.0), ("batch", 0.03, 4.0)), burst=(1200, 1800, factor))
        print("seed", seed, "burst factor", factor, "requests", len(requests), "load", round(sum(r[2] for r in requests) / 3600, 3), "load in burst", round(sum(r[2] for r in requests if 1200 <= r[0] < 1800) / 600, 3))
        report("strict", served(requests, lambda r: (LEVEL[r[1]], r[0])))
        for age in (15, 30, 60, 120, 300):
            report(f"handicap {age} s", served(requests, lambda r: r[0] + LEVEL[r[1]] * age))
        report("first come", served(requests, lambda r: r[0]))
        report("strict, every 10th", served(requests, lambda r: (LEVEL[r[1]], r[0]), 10))
