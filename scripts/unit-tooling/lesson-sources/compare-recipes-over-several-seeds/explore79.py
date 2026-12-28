import sys, time, math, statistics, itertools
sys.path.insert(0, 'repo/scenarios/compare-recipes-over-several-seeds/python/src')
sys.path.insert(0, 'repo/scenarios/compare-recipes-over-several-seeds/python/tests')
from lesson_support import chance_another_way, pairs, RUN
from seed_spread.solution import chance, shipped, gap, mean, RUNS, LIMIT
t = time.time()
same = pairs(0, 5)
runs = [r for a, b in same for r in a + b]
print('equal recipes: runs', len(runs), 'mean', round(statistics.mean(runs), 2), 'sd', round(statistics.stdev(runs), 2), 'lesson sd old/new', round(statistics.stdev(RUNS["old"]), 2), round(statistics.stdev(RUNS["new"]), 2))
print(' seed 0: second ahead', sum(1 for a, b in same if shipped(a, b) > 0), 'level', sum(1 for a, b in same if shipped(a, b) == 0), 'behind', sum(1 for a, b in same if shipped(a, b) < 0))
print(' seed 0 apart by 14 or more', sum(1 for a, b in same if abs(shipped(a, b)) >= 14), '| by 10 or more', sum(1 for a, b in same if abs(shipped(a, b)) >= 10), '| by 20 or more', sum(1 for a, b in same if abs(shipped(a, b)) >= 20))
print(' test at five seeds calls a difference in', sum(1 for a, b in same if chance(a, b)[0] < LIMIT))
print(' oracle disagreements in 60:', sum(1 for a, b in same[:60] if chance(a, b)[1:] != chance_another_way(a, b)[1:]))
for effect in (10, 20):
    real = pairs(effect, 5)
    print(f'real difference of {effect} answers, five seeds, 1000 pairs: seed 0 picks the worse in', sum(1 for a, b in real if shipped(a, b) < 0), 'level', sum(1 for a, b in real if shipped(a, b) == 0),
          '| the mean of five picks the worse in', sum(1 for a, b in real if gap(a, b) < 0), 'level', sum(1 for a, b in real if gap(a, b) == 0), '| shown', sum(1 for a, b in real if chance(a, b)[0] < LIMIT),
          '| shown and in the wrong direction', sum(1 for a, b in real if chance(a, b)[0] < LIMIT and gap(a, b) < 0))
    for seeds in (3, 4, 6):
        some = pairs(effect, seeds)
        print(f'   {seeds} seeds: shown in', sum(1 for a, b in some if chance(a, b)[0] < LIMIT), 'of', len(some), 'lowest possible chance', round(2 / math.comb(2 * seeds, seeds), 4))
    some = pairs(effect, 8, 200)
    print('   8 seeds: shown in', sum(1 for a, b in some if chance(a, b)[0] < LIMIT), 'of', len(some), 'lowest possible chance', round(2 / math.comb(16, 8), 5))
print('seconds', round(time.time() - t, 1))
# runs stored as rates (floats) against whole numbers
def chance_rates(first, second):
    a = [v / 1000 for v in first]; b = [v / 1000 for v in second]
    obs = abs(mean(b) - mean(a)); pooled = a + b; far = 0
    for picked in itertools.combinations(range(len(pooled)), len(a)):
        one = [v for i, v in enumerate(pooled) if i in picked]; other = [v for i, v in enumerate(pooled) if i not in picked]
        far += abs(mean(other) - mean(one)) >= obs
    return far
d = [(a, b, chance(a, b)[1], chance_rates(a, b)) for a, b in same]
bad = [x for x in d if x[2] != x[3]]
print('runs stored as rates: the count differs in', len(bad), 'of', len(d), '| verdicts differ in', sum(1 for a, b, e, f in bad if (e / 252 < LIMIT) != (f / 252 < LIMIT)), '| lesson new', chance_rates(RUNS["old"], RUNS["new"]), 'wide', chance_rates(RUNS["old"], RUNS["wide"]))
if bad: print(' example', bad[0])
print('seconds', round(time.time() - t, 1))
