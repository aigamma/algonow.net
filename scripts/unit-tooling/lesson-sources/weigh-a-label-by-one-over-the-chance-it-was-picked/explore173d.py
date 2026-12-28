"""Are the far draws luck? 2,000 draws with the seeds of the tests, and 2,000 with seeds drawn from one generator."""
import random, statistics, sys
sys.path.insert(0, 'src'); sys.path.insert(0, 'tests')
import lesson_support as L
from pick_weights import solution
prompts = L.traffic()
truth = sum(a for n, m, a in prompts) / len(prompts)
rows = [(solution.chance_of(m), 1 / solution.chance_of(m), a) for n, m, a in prompts]
theory = (sum((1 - c) / c * ((1 if a else 0) - truth) ** 2 for c, w, a in rows) / len(rows) ** 2) ** 0.5
print('theory sd', round(theory, 5))
def run(seeds):
    out = []
    for seed in seeds:
        rng = random.Random(seed)
        draw = rng.random
        heavy = total = 0.0
        for c, w, a in rows:
            if draw() < c:
                total += w
                if a:
                    heavy += w
        out.append(heavy / total - truth)
    return out
def told(name, devs):
    sd = statistics.pstdev(devs)
    print(name, 'draws', len(devs), 'mean', round(statistics.fmean(devs), 5), 'sd', round(sd, 5), 'beyond 3 theory sd', sum(abs(d) > 3 * theory for d in devs), 'beyond 4', sum(abs(d) > 4 * theory for d in devs), 'worst', round(max(abs(d) for d in devs), 4))
first = run([1000 * 17301 + k for k in range(200)])
told('the 200 of the tests', first)
told('2000 like the tests', run([1000 * 17301 + k for k in range(2000)]))
master = random.Random(99)
told('2000 from one generator', run([master.getrandbits(60) for k in range(2000)]))
