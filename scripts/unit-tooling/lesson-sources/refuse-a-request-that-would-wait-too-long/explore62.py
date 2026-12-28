import sys, pathlib, random
root = pathlib.Path('repo/scenarios/refuse-a-request-that-would-wait-too-long/python').resolve()
sys.path.insert(0, str(root / 'src')); sys.path.insert(0, str(root / 'tests'))
from load_shedding.solution import ARRIVALS, SERVICE, PATIENCE, run_shipped, run, in_time, busy_until
import lesson_support as L
print('lesson stepped shipped == formula:', L.stepped(ARRIVALS, SERVICE) == run_shipped(ARRIVALS, SERVICE), '| rule:', L.stepped(ARRIVALS, SERVICE, patience=PATIENCE) == run(ARRIVALS, SERVICE, PATIENCE))
for places in (0, 1, 2, 3):
    a = L.run_bounded(ARRIVALS, SERVICE, places)
    print('lesson bounded', places, 'in time', in_time(ARRIVALS, a, PATIENCE), 'refused', a.count(None), 'late', sum(1 for i, m in enumerate(a) if m is not None and m - ARRIVALS[i] > PATIENCE), 'stepped equal', L.stepped(ARRIVALS, SERVICE, places=places) == a)
rng = random.Random(1)
bad = 0
for _ in range(3000):
    arr = L.random_arrivals(rng)
    if L.stepped(arr, 2.0) != run_shipped(arr, 2.0) or L.stepped(arr, 2.0, patience=5.0) != run(arr, 2.0, 5.0): bad += 1
    for places in (0, 1, 2):
        if L.stepped(arr, 2.0, places=places) != L.run_bounded(arr, 2.0, places): bad += 1
print('random mismatches', bad)
for load in L.LOADS['loads']:
    arr = L.arrivals_at(load)
    old = run_shipped(arr, 2.0); new = run(arr, 2.0, 5.0)
    row = [load, 'span', round(arr[-1]), 'shipped in time', in_time(arr, old, 5.0), 'busy', round(busy_until(old)), '| rule in time', in_time(arr, new, 5.0), 'refused', new.count(None), 'busy', round(busy_until(new))]
    for places in (1, 2):
        b = L.run_bounded(arr, 2.0, places)
        row += [f'| places {places} in time', in_time(arr, b, 5.0), 'refused', b.count(None), 'late', sum(1 for i, m in enumerate(b) if m is not None and m - arr[i] > 5.0)]
    print(*row)
