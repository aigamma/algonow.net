"""Lesson 169: the numbers of the seeded releases, with the lesson's own functions."""
import sys, time
sys.path.insert(0, 'repo/scenarios/hold-each-slice-to-a-stricter-bar-when-you-check-many/python/src')
sys.path.insert(0, 'repo/scenarios/hold-each-slice-to-a-stricter-bar-when-you-check-many/python/tests')
import lesson_support as ls
start = time.time()
for questions in (300, 600):
    for case in ls.CASES:
        print(questions, case)
        for way, numbers in ls.measured(case, questions).items():
            print(f"   {way:<10}{numbers}")
print('seconds', round(time.time() - start, 1))
# the draw: the mean and the spread of 20,000 draws against the exact ones
import random, statistics
rng = random.Random(1)
got = [ls.hits(rng, 300, 0.06) for _ in range(20000)]
print(statistics.mean(got), statistics.pvariance(got), 300 * 0.06, 300 * 0.06 * 0.94, ls.summed(4, 0.5))
