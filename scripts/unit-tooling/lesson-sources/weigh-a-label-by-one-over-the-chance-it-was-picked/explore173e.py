"""Print the values that the tests pin."""
import collections, random, statistics, sys
sys.path.insert(0, 'src'); sys.path.insert(0, 'tests')
import lesson_support as L, trace_support as T
from pick_weights import solution as S, practice_answer as A, starter as ST
print('constructs', (1, 0.03, False)[-1], (1, 0.03, 1.0, True)[-1], 1 / 0.25, 1 / 0.5, f"{0.5:>6.2f}|", f"{4.0:>6.1f}|", f"{100 * 6 / 11:.1f}", f"{6.25:.1f}", f"{18.75:.1f}", f"{'id':>3}|", repr(random.Random(1).random()), 0 < 0.25 <= 1, 0 < 0 <= 1, 0 < 1.5 <= 1)
r = random.Random(1); one = [r.random() for _ in range(3)]; print(one)
print('margins', [S.chance_of(m) for m in T.MARGINS])
lab = S.picked(S.PROMPTS, random.Random(S.SEED))
print('labeled', lab)
print('plain', S.plain(lab), S.plain(S.PROMPTS), S.plain([]), 'weighted', S.weighted(lab), S.weighted([]))
print('groups', T.groups(S.PROMPTS, lab))
by = collections.defaultdict(lambda: [0, 0])
for n, m, a in S.PROMPTS:
    by[S.chance_of(m)][0] += 1; by[S.chance_of(m)][1] += a
print('table by chance', dict(by))
print('shares', [T.tried(S.share, p, w) for p, w in T.SHARES])
for labeled in T.LISTS:
    print(' list', [row[2] for row in labeled], T.tried(S.plain, labeled), T.tried(S.weighted, labeled), T.tried(ST.effective, labeled), T.tried(A.effective, labeled))
for prompts, numbers in T.PICKS:
    print(' pick', numbers, S.picked(prompts, T.Given(numbers)))
# over 1000 seeds on the lesson table
plain, weighted, heavy_s, total_s, closer, sizes, picks = [], [], [], [], 0, [], collections.Counter()
for seed in range(1, 1001):
    labeled = S.picked(S.PROMPTS, random.Random(seed))
    a, n = S.plain(labeled); h, t = S.weighted(labeled)
    plain.append(a / n); weighted.append(h / t); heavy_s.append(h); total_s.append(t); sizes.append(n)
    closer += abs(h / t - 0.7) < abs(a / n - 0.7)
    for row in labeled: picks[row[0]] += 1
print('1000 seeds: plain mean', round(statistics.fmean(plain), 4), 'weighted', round(statistics.fmean(weighted), 4), 'closer', closer, 'heavy mean', round(statistics.fmean(heavy_s), 3), 'total mean', round(statistics.fmean(total_s), 3), 'sizes', min(sizes), max(sizes), round(statistics.fmean(sizes), 3),
      'weighted min max', round(min(weighted), 4), round(max(weighted), 4), 'plain min max', round(min(plain), 4), round(max(plain), 4), 'plain above 0.7 in', sum(p > 0.7 for p in plain), 'weighted above', sum(w > 0.7 for w in weighted), 'weighted within 0.1', sum(abs(w - 0.7) <= 0.1 for w in weighted), 'plain within 0.1', sum(abs(p - 0.7) <= 0.1 for p in plain))
print('picks per prompt', [picks[n] for n in range(1, 21)])
print('practice', ST.effective(ST.LABELED), A.effective(A.LABELED), 576 / 68, T.counts(A.LABELED), ST.LABELED == lab, A.LABELED == lab)
rng = random.Random(173)
low = high = 0
for _ in range(300):
    labeled = [(i, 0.5, rng.choice([1.0, 0.5, 0.25, 0.1, 0.05]), True) for i in range(rng.randint(1, 30))]
    e = A.effective(labeled)
    assert abs(e - L.effective(labeled)) < 1e-9
    low += e < 1 - 1e-9; high += e > len(labeled) + 1e-9
print('bounds', low, high)
