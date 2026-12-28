"""Print what the seeded traffic gives, for the tests to pin."""
import collections, random, statistics, sys, time
sys.path.insert(0, 'src'); sys.path.insert(0, 'tests')
import lesson_support as L
from pick_weights import solution, practice_answer, starter
t = time.time()
prompts = L.traffic()
print('prompts', len(prompts), 'agree', sum(a for n, m, a in prompts), 'by chance', sorted(collections.Counter(solution.chance_of(m) for n, m, a in prompts).items()))
for c in (1.0, 0.5, 0.25):
    group = [a for n, m, a in prompts if solution.chance_of(m) == c]
    print(' chance', c, 'prompts', len(group), 'agree', sum(group), round(sum(group) / len(group), 4))
print('measured', L.measured())
print('other seed', L.measured(17302))
print('steep', L.measured(chance=L.steep))
one = L.labels(0)
print('draw 0: labels', len(one), 'plain', solution.plain(one), 'weighted', solution.weighted(one), 'effective', practice_answer.effective(one), L.effective(one), 'starter', starter.effective(one))
print(' by chance', sorted(collections.Counter(c for n, m, c, a in one).items()))
st = L.labels(0, chance=L.steep)
print('steep draw 0: labels', len(st), 'effective', practice_answer.effective(st), 'weighted', solution.weighted(st))
print('seconds', round(time.time() - t, 1))
# the twenty prompts of the lesson over many seeds
truth = 14 / 20
plain, weighted, closer, sizes = [], [], 0, []
for seed in range(1, 1001):
    labeled = solution.picked(solution.PROMPTS, random.Random(seed))
    a, n = solution.plain(labeled); h, tot = solution.weighted(labeled)
    plain.append(a / n); weighted.append(h / tot); sizes.append(n)
    closer += abs(h / tot - truth) < abs(a / n - truth)
print('lesson table over 1000 seeds: plain mean', round(statistics.fmean(plain), 4), 'weighted mean', round(statistics.fmean(weighted), 4), 'sd', round(statistics.pstdev(plain), 4), round(statistics.pstdev(weighted), 4), 'weighted closer in', closer,
      'range weighted', round(min(weighted), 3), round(max(weighted), 3), 'labels', min(sizes), max(sizes), round(statistics.fmean(sizes), 2))
print('seeds 1..12 weighted', [round(w, 3) for w in weighted[:12]])
