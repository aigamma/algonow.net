import sys, time as clock
sys.path.insert(0, 'repo/scenarios/finish-requests-in-flight-before-the-process-exits/python/src')
sys.path.insert(0, 'repo/scenarios/finish-requests-in-flight-before-the-process-exits/python/tests')
from lesson_support import *
from drain_first.solution import REQUESTS, STOP, GRACE, at_once, drained, exit_second, cut_off
from drain_first import practice_answer as pa, starter
t = clock.time()
print(played(REQUESTS, STOP, 0), played(REQUESTS, STOP, GRACE))
assert played(REQUESTS, STOP, 0) == ([at_once(r, STOP) for r in REQUESTS], exit_second(REQUESTS, STOP, 0))
assert played(REQUESTS, STOP, GRACE) == ([drained(r, STOP, GRACE) for r in REQUESTS], exit_second(REQUESTS, STOP, GRACE))
print('practice', played(REQUESTS, STOP, GRACE, notice=5), [pa.drained(r, STOP, GRACE, 5) for r in REQUESTS], played(REQUESTS, STOP, GRACE, notice=5, refuse=True)[0] == [starter.drained(r, STOP, GRACE, 5) for r in REQUESTS])
all_d = deploys()
stop = RUN["stop"]
reqs = sum(len(d) for d in all_d)
durs = sorted(takes for d in all_d for a, takes in d)
pct = lambda p: durs[min(len(durs) - 1, int(p * len(durs)))]
print('deploys', len(all_d), 'requests', reqs, 'long', sum(1 for x in durs if x >= 20), 'p50', pct(0.5), 'p90', pct(0.9), 'p95', pct(0.95), 'p99', pct(0.99), 'max', durs[-1])
inflight = [[(a, k) for a, k in d if a < stop < a + k] for d in all_d]
print('in flight at the signal: total', sum(len(x) for x in inflight), 'mean', round(sum(len(x) for x in inflight) / len(all_d), 2), 'long among them', sum(1 for x in inflight for a, k in x if k >= 20), 'deploys with none', sum(1 for x in inflight if not x))
print('as shipped: cut', sum(cut_off([at_once(r, stop) for r in d]) for d in all_d), 'deploys with a cut', sum(1 for d in all_d if cut_off([at_once(r, stop) for r in d])), 'seconds of work thrown away', sum(stop - a for x in inflight for a, k in x))
for g in (5, 10, 30, 60, 120, 180):
    cut = sum(cut_off([drained(r, stop, g) for r in d]) for d in all_d)
    waits = [exit_second(d, stop, g) - stop for d in all_d]
    print('grace', g, 'cut', cut, 'deploys with a cut', sum(1 for d in all_d if cut_off([drained(r, stop, g) for r in d])), 'mean wait', round(sum(waits) / len(waits), 1), 'max wait', max(waits), 'seconds thrown away', sum(stop + g - a for d in all_d for a, k in d if a < stop and a + k > stop + g))
bad = 0
for d in all_d[:200]:
    for g in (0, 30, 120):
        if played(d, stop, g) != ([drained(r, stop, g) for r in d], exit_second(d, stop, g)): bad += 1
print('oracle mismatches', bad)
hung = deploys(hang=RUN["hang"])
print('with hangs: requests that never end', sum(1 for d in hung for a, k in d if k == FOREVER), 'deploys with one in flight at the signal', sum(1 for d in hung if any(a < stop and k == FOREVER for a, k in d)), 'exit with grace 60 max', max(exit_second(d, stop, 60) for d in hung) - stop, 'exit without a limit: deploys that never exit', sum(1 for d in hung if exit_second(d, stop, FOREVER) > stop + 10 ** 6))
win = [(a, k) for d in all_d for a, k in d if stop <= a < stop + 5]
print('notice 5: requests in the window', len(win), 'as shipped refused', sum(1 for d in all_d for r in d if starter.drained(r, stop, 60, 5) == 'refused'), 'answer finished', sum(1 for r in win if pa.drained(r, stop, 60, 5) == 'finished'), 'cut', sum(1 for r in win if pa.drained(r, stop, 60, 5).startswith('cut')))
print('seconds', round(clock.time() - t, 2))
