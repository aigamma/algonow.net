import sys, math, time
sys.path.insert(0, 'repo/scenarios/stop-the-run-on-a-loss-that-is-not-a-number/python/src')
sys.path.insert(0, 'repo/scenarios/stop-the-run-on-a-loss-that-is-not-a-number/python/tests')
from lesson_support import *
from finite_loss.solution import LOSSES, LIMIT, over_limit, is_bad, first_bad, last_good
from finite_loss import practice_answer as pa, starter
t = time.time()
all_runs = runs()
print('kinds', {k: sum(1 for l, kind in all_runs if kind == k) for k in ('healthy', 'bad batch', 'blow up')}, 'steps', {len(l) for l, k in all_runs})
rows = {}
for losses, kind in all_runs:
    shipped = first_bad(losses, LIMIT, over_limit); ruled = first_bad(losses, LIMIT, is_bad); turned = first_bad(losses, LIMIT, turned_around)
    assert ruled == first_bad_another_way(losses, LIMIT)
    r = rows.setdefault(kind, dict(shipped=0, ruled=0, turned=0, same=0, turned_same=0, wasted=0, at_first_nan=0, kept_ok=0))
    r['shipped'] += shipped is not None; r['ruled'] += ruled is not None; r['turned'] += turned is not None
    r['same'] += (shipped == ruled and ruled is not None); r['turned_same'] += turned == ruled
    if ruled is not None and shipped is None:
        r['wasted'] += len(losses) - ruled + 1
    first_nan = next((i + 1 for i, x in enumerate(losses) if x != x), None)
    r['at_first_nan'] += (first_nan is not None and ruled == first_nan)
    kept = last_good(losses, LIMIT)
    r['kept_ok'] += (kept is not None and math.isfinite(losses[kept - 1]) and losses[kept - 1] <= LIMIT)
print(rows)
bb = [l for l, k in all_runs if k == 'bad batch']
firsts = sorted(first_bad(l, LIMIT, is_bad) for l in bb)
print('bad batch: first step min/median/max', firsts[0], firsts[len(firsts) // 2], firsts[-1], 'mean wasted', round(sum(len(l) - first_bad(l, LIMIT, is_bad) + 1 for l in bb) / len(bb), 1), 'kept None', sum(1 for l in bb if last_good(l, LIMIT) is None))
blow = [l for l, k in all_runs if k == 'blow up']
print('blow up: not stopped', [(len(l) - next(i for i, x in enumerate(l) if x > 3.2), round(max(l), 2)) for l in blow if first_bad(l, LIMIT, is_bad) is None], 'largest finite', max(max(l) for l in blow), 'any inf', any(math.isinf(x) for l in blow for x in l))
print('healthy max loss', round(max(max(l) for l, k in all_runs if k == 'healthy'), 3))
lists = one_nan_somewhere(9302)
true_min = [min(x for x in l if x == x) for l in lists]
print('min nan', sum(1 for l in lists if math.isnan(min(l))), 'nan first', sum(1 for l in lists if math.isnan(l[0])), 'min right', sum(1 for l, m in zip(lists, true_min) if min(l) == m))
print('max nan', sum(1 for l in lists if math.isnan(max(l))))
print('sorted first right', sum(1 for l, m in zip(lists, true_min) if sorted(l)[0] == m), 'order right', sum(1 for l in lists if [x for x in sorted(l) if x == x] == sorted(x for x in l if x == x)))
print('mean nan', sum(1 for l in lists if math.isnan(sum(l) / len(l))))
ra = [running_average(l) for l in lists]
print('running avg last is nan', sum(1 for r in ra if math.isnan(r[-1])), 'steps with nan average', sum(sum(1 for x in r if x != x) for r in ra), 'of', sum(len(r) for r in ra))
rn = [running_average(l, numbers_only=True) for l in lists]
print('numbers only last finite', sum(1 for r in rn if r[-1] is not None and math.isfinite(r[-1])), 'none values', sum(sum(1 for x in r if x is None) for r in rn))
print('best right', sum(1 for l, m in zip(lists, true_min) if l[pa.best(l) - 1] == m and pa.best(l) == best_another_way(l)), 'starter best right', sum(1 for l, m in zip(lists, true_min) if l[starter.best(l) - 1] == m))
print('turned around: nan', turned_around(NAN, 10.0), 'inf', turned_around(INF, 10.0), '-inf', turned_around(-INF, 10.0), 'is_bad -inf', is_bad(-INF, 10.0))
hg = gradients(9303, 'huge'); ng = gradients(9303, 'nan')
ch = [clip(g, 1.0) for g in hg]; cn = [clip(g, 1.0) for g in ng]
print('huge: norms before min', round(min(global_norm(g) for g in hg), 1), 'after max', round(max(global_norm(g) for g in ch), 6), 'clipped to at most 1', sum(1 for g in ch if global_norm(g) <= 1.0 + 1e-9))
print('nan: still nan after clip', sum(1 for g in cn if any(x != x for x in g)), 'norm nan', sum(1 for g in ng if math.isnan(global_norm(g))), 'others unchanged', sum(1 for g, c in zip(ng, cn) if all(a == b for a, b in zip(g, c) if a == a)), 'weight after update nan', sum(1 for c in cn if any(math.isnan(0.5 - 0.1 * x) for x in c)))
print('seconds', round(time.time() - t, 2))
