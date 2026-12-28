import sys
sys.path.insert(0, 'repo/scenarios/treat-a-sentinel-as-missing-not-as-a-number/python/src')
sys.path.insert(0, 'repo/scenarios/treat-a-sentinel-as-missing-not-as-a-number/python/tests')
from lesson_support import *
from sentinel_missing import solution as sol, practice_answer as pa, starter
KEEP = sol.KEEP
def full(stars): return sum(stars) / len(stars)
def report(label, w, sentinels=(-1,)):
    cells = sum(len(e) for s, e in w)
    missing = sum(1 for s, e in w for v in e if v in sentinels)
    unrated = sum(1 for s, e in w if all(v in sentinels for v in e))
    should = [full(s) >= KEEP for s, e in w]
    shipped = [sol.mean_as_shipped(e) for s, e in w]
    ruled = [sol.mean_of(e) for s, e in w]
    kept_shipped = [sol.kept(m) for m in shipped]
    kept_ruled = [sol.kept(m) for m, c in ruled]
    print(label, 'answers', len(w), 'cells', cells, 'missing', missing, 'rated', cells - missing, 'unrated answers', unrated, 'should keep', sum(should))
    print('  shipped kept', sum(kept_shipped), 'of should-keep dropped', sum(1 for a, b in zip(should, kept_shipped) if a and not b), 'kept wrongly', sum(1 for a, b in zip(should, kept_shipped) if b and not a),
          'mean shift', round(sum(m - full(s) for m, (s, e) in zip(shipped, w)) / len(w), 3))
    rated = [(a, b, m, c, s) for a, b, (m, c), (s, e) in zip(should, kept_ruled, ruled, w) if m is not None]
    print('  rule kept', sum(kept_ruled), 'false drops', sum(1 for a, b, m, c, s in rated if a and not b), 'false keeps', sum(1 for a, b, m, c, s in rated if b and not a), 'right', sum(1 for a, b, m, c, s in rated if a == b), 'of rated', len(rated),
          'should-keep without a rating', sum(1 for a, (m, c) in zip(should, ruled) if a and m is None), 'mean shift', round(sum(m - full(s) for a, b, m, c, s in rated) / len(rated), 4))
    return should, ruled, kept_ruled
w = world()
should, ruled, kept_ruled = report('at random', w)
for n in range(0, 9):
    rows = [(a, b) for a, b, (m, c) in zip(should, kept_ruled, ruled) if c == n]
    print('   ratings', n, 'answers', len(rows), 'wrong', sum(1 for a, b in rows if a != b), 'false keeps', sum(1 for a, b in rows if b and not a))
for least in (2, 3, 4):
    k = [b and c >= least for b, (m, c) in zip(kept_ruled, ruled)]
    print('  at least', least, 'ratings: kept', sum(k), 'false keeps', sum(1 for a, b in zip(should, k) if b and not a), 'false drops', sum(1 for a, b in zip(should, k) if a and not b))
# rivals
present = [v for s, e in w for v in e if v != -1]
overall = sum(present) / len(present)
print('  mean of all present ratings', round(overall, 3))
for name, value in (('fill with the overall mean', overall), ('fill with 3', 3), ('fill with 0', 0)):
    filled = [sum(value if v == -1 else v for v in e) / len(e) for s, e in w]
    k = [m >= KEEP for m in filled]
    print('  ', name, 'kept', sum(k), 'false drops', sum(1 for a, b in zip(should, k) if a and not b), 'false keeps', sum(1 for a, b in zip(should, k) if b and not a))
print('  complete answers (all 8 rated)', sum(1 for s, e in w if -1 not in e), 'with 7 or more', sum(1 for s, e in w if e.count(-1) <= 1))
w2 = world(by_mood=BY_MOOD)
report('by mood', w2)
w3 = world(sentinels=(-1, 0))
src = [0 if 0 in e else (-1 if -1 in e else None) for s, e in w3]
print('two sources: mobile', src.count(0), 'web', src.count(-1), 'no sentinel in list', src.count(None))
should3 = [full(s) >= KEEP for s, e in w3]
for label, mod in (('starter', starter), ('answer', pa)):
    k = [mod.kept(mod.mean_of(e)[0]) for s, e in w3]
    print('  ', label, 'kept', sum(k), 'false drops', sum(1 for a, b in zip(should3, k) if a and not b), 'false keeps', sum(1 for a, b in zip(should3, k) if b and not a), 'should', sum(should3))
k_mobile = [(a, starter.kept(starter.mean_of(e)[0])) for a, (s, e), so in zip(should3, w3, src) if so == 0]
print('   starter on the mobile answers: should keep', sum(a for a, b in k_mobile), 'kept', sum(b for a, b in k_mobile), 'of', len(k_mobile))
mismatch = sum(1 for s, e in w for m, c in [sol.mean_of(e)] for om, oc in [mean_another_way(e)] if c != oc or (m is None) != (om is None) or (m is not None and abs(m - float(om)) > 1e-12))
print('oracle mismatches', mismatch)
