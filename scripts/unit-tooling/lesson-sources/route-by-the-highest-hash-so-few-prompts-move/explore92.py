import sys, time
sys.path.insert(0, 'repo/scenarios/route-by-the-highest-hash-so-few-prompts-move/python/src')
sys.path.insert(0, 'repo/scenarios/route-by-the-highest-hash-so-few-prompts-move/python/tests')
from lesson_support import *
from highest_hash.solution import PROMPTS, REPLICAS, ADDED, number_of, by_remainder, by_highest, moved
t = time.time()
for p in PROMPTS:
    assert number_of(p) == number_another_way(p) and by_remainder(p, REPLICAS) == by_remainder_another_way(p, REPLICAS) and by_highest(p, REPLICAS) == by_highest_another_way(p, REPLICAS)
ps = names()
def reps(n): return [f"node{i}" for i in range(1, n + 1)]
for before, after in ((4, 5), (8, 9), (4, 3), (16, 17)):
    a, b = reps(before), reps(after)
    mr = moved(ps, a, b, by_remainder); mh = moved(ps, a, b, by_highest)
    new = [r for r in b if r not in a]; gone = [r for r in a if r not in b]
    to_new = sum(1 for p in mh if by_highest(p, b) in new) if new else None
    from_gone = sum(1 for p in mh if by_highest(p, a) in gone) if gone else None
    print(f"{before} -> {after}: by remainder {len(mr)} of {len(ps)} move; by highest {len(mh)} move; to the new one {to_new}; from the one that left {from_gone}", round(time.time() - t, 1))
loads = {}
for p in ps:
    r = by_highest(p, reps(4)); loads[r] = loads.get(r, 0) + 1
print('loads by highest', sorted(loads.values()))
loads = {}
for p in ps:
    r = by_remainder(p, reps(4)); loads[r] = loads.get(r, 0) + 1
print('loads by remainder', sorted(loads.values()))
for points in (1, 10, 100):
    a, b = ring(reps(4), points), ring(reps(5), points)
    mv = sum(1 for p in ps if by_ring(p, a) != by_ring(p, b))
    loads = {}
    for p in ps:
        r = by_ring(p, a); loads[r] = loads.get(r, 0) + 1
    print(f"ring with {points} points: {mv} move; loads {sorted(loads.values())}")
reqs = stream()
warm = RUN['warm']
for name, choose in (('remainder', by_remainder), ('highest', by_highest)):
    hits = seen_before(reqs, lambda n: reps(4) if n < warm else reps(5), choose)
    print(name, 'hits in the last 5000 before the change', sum(hits[warm - 5000:warm]), 'in the first 2000 after', sum(hits[warm:warm + 2000]), 'in the first 5000 after', sum(hits[warm:warm + 5000]), 'in the 10000 after', sum(hits[warm:]))
steady = seen_before(reqs, lambda n: reps(4), by_highest)
print('no change: hits in the same 2000', sum(steady[warm:warm + 2000]), '5000', sum(steady[warm:warm + 5000]))
print('built-in hash places for 8 seeds:', builtin_places('support-bot', 4, range(1, 9)), 'sha place', number_of('support-bot') % 4)
print('seconds', round(time.time() - t, 1))
