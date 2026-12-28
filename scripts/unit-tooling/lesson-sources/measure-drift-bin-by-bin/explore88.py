import sys, time, random, statistics
sys.path.insert(0, 'repo/scenarios/measure-drift-bin-by-bin/python/src')
sys.path.insert(0, 'repo/scenarios/measure-drift-bin-by-bin/python/tests')
from lesson_support import *
from bin_drift.solution import TRAINING, LIVE, EDGES, mean, means_apart, shares, parts, psi
t = time.time()
assert shares(TRAINING, EDGES) == shares_another_way(TRAINING, EDGES)
print('lesson psi', psi(shares(TRAINING, EDGES), shares(LIVE, EDGES)), psi_another_way(shares(TRAINING, EDGES), shares(LIVE, EDGES)))
print('lesson gap', largest_gap(sorted(TRAINING), LIVE), 'limit', gap_limit(20, 20))
train = training()
ordered = sorted(train)
before = shares(train, EDGES)
print('training mean', round(mean(train), 2), 'shares', [round(x, 4) for x in before])
for size, days in ((200, 1000), (2000, 200)):
    for kind in ('same', 'two_groups', 'longer'):
        rng = random.Random(RUN['seed'] + size + len(kind))
        ps, ms, gs = [], [], []
        empty = 0
        for _ in range(days):
            live = day(rng, kind, size)
            now = shares(live, EDGES)
            empty += 1 if min(now) == 0 else 0
            ps.append(psi(before, now)); ms.append(means_apart(train, live)); gs.append(largest_gap(ordered, live))
        lim = gap_limit(len(train), size)
        print(f"n={size} {kind:<11} psi mean {statistics.mean(ps):.4f} p95 {nearest_rank(ps, 95):.4f} max {max(ps):.4f} | psi>0.25: {sum(1 for p in ps if p > 0.25)} psi>0.1: {sum(1 for p in ps if p > 0.1)} | mean apart mean {statistics.mean(ms):.4f}, alerts {sum(1 for m in ms if m > 0.10)} | gap mean {statistics.mean(gs):.4f} > {lim:.4f}: {sum(1 for g in gs if g > lim)} | days with an empty bin {empty} of {days}")
print('seconds', round(time.time() - t, 1))
# twenty against twenty: the toy size of the worked example
rng = random.Random(8899)
ps = []
for _ in range(1000):
    a = [length(rng, 220, 100) for _ in range(20)]
    b = [length(rng, 220, 100) for _ in range(20)]
    ps.append(psi(shares(a, EDGES), shares(b, EDGES)))
print('20 vs 20 same: psi mean', round(statistics.mean(ps), 3), 'median', round(statistics.median(ps), 3), 'p95', round(nearest_rank(ps, 95), 3), '> 0.25:', sum(1 for p in ps if p > 0.25), '> 1.301:', sum(1 for p in ps if p > 1.301))
rng = random.Random(8898)
ps = []
for _ in range(1000):
    b = [length(rng, 220, 100) for _ in range(20)]
    ps.append(psi(before, shares(b, EDGES)))
print('20 vs 5000 same: psi mean', round(statistics.mean(ps), 3), '> 0.25:', sum(1 for p in ps if p > 0.25))
