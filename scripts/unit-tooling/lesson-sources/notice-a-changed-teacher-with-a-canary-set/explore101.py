import sys, random
sys.path.insert(0, 'repo/scenarios/notice-a-changed-teacher-with-a-canary-set/python/src')
sys.path.insert(0, 'repo/scenarios/notice-a-changed-teacher-with-a-canary-set/python/tests')
from lesson_support import *
from canary_set import solution as sol, practice_answer as pa, starter
LIMIT = sol.LIMIT
CH = ("refund", "billing")
RARE = ("order", "login")
def stops(cs, limit=LIMIT): return sum(1 for kinds, before, now in cs if not sol.goes_on(before, now, limit))
def share(cs): return round(sum(sol.same(b, n) for k, b, n in cs) / sum(len(b) for k, b, n in cs), 4)
for size in (5, 10, 20, 50, 100):
    calm, moved_, rare = checks(size), checks(size, CH), checks(size, RARE)
    print('size', size, 'false alarms', stops(calm), 'misses', 2000 - stops(moved_), 'rare misses', 2000 - stops(rare), 'agreement calm', share(calm), 'changed', share(moved_), 'rare', share(rare))
for limit in (0.7, 0.8, 0.9, 1.0):
    print('size 20 limit', limit, 'false alarms', stops(checks(20), limit), 'misses', 2000 - stops(checks(20, CH), limit))
def by_class_stop(kinds, before, now, limit=LIMIT):
    for c in CLASSES:
        b = [x for k, x in zip(kinds, before) if k == c]; n = [x for k, x in zip(kinds, now) if k == c]
        if not sol.goes_on(b, n, limit): return True
    return False
for size in (20, 40, 100):
    calm, rare, moved_ = checks(size, by_class=True), checks(size, RARE, by_class=True), checks(size, CH, by_class=True)
    print('by class size', size, 'per-class rule: false alarms', sum(by_class_stop(*c) for c in calm), 'rare misses', 2000 - sum(by_class_stop(*c) for c in rare), 'refund misses', 2000 - sum(by_class_stop(*c) for c in moved_),
          '| overall rule on the same canary: false alarms', stops(calm), 'rare misses', 2000 - stops(rare))
# the shares of the labels of a part, against the shares of the first part
def shares_of(labels): return [labels.count(c) / len(labels) for c in CLASSES]
def shares_stop(first, today, most=0.08): return max(abs(a - b) for a, b in zip(shares_of(first), shares_of(today))) > most
QUIET = [0.25, 0.3125, 0.25, 0.1875]
for most in (0.05, 0.08, 0.1):
    rng = random.Random(RUN['seed'])
    fa = miss = shift = rare_miss = 0
    for _ in range(2000):
        first = part(rng, 500)
        fa += shares_stop(first, part(rng, 500), most)
        miss += not shares_stop(first, part(rng, 500, CH), most)
        rare_miss += not shares_stop(first, part(rng, 500, RARE), most)
        shift += shares_stop(first, part(rng, 500, None, QUIET), most)
    print('shares rule, most', most, 'false alarms', fa, 'misses', miss, 'rare misses', rare_miss, 'stops on a changed mix with the same teacher', shift)
cs = checks(20, CH)
top = [max(pa.moved(b, n).items(), key=lambda item: item[1])[0] if pa.moved(b, n) else None for k, b, n in cs]
print('practice: most frequent pair is refund to billing in', top.count(("refund", "billing")), 'of', len(cs), '; no change at all', top.count(None), '; starter top', [max(starter.moved(b, n).items(), key=lambda item: item[1])[0] if starter.moved(b, n) else None for k, b, n in cs].count('refund'))
print('pairs in all changed checks', sorted(((v, k) for k, v in __import__('collections').Counter(p for k, b, n in cs for p, c in pa.moved(b, n).items() for _ in range(c)).items()), reverse=True)[:5])
print('oracle', sum(1 for size in (10, 20) for k, b, n in checks(size, CH) if sol.same(b, n) != same_another_way(b, n)))
print('calls: canary of 20 before 4 parts', 80, 'labels per part 500 -> share', 80 / 2000)
