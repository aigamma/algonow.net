import sys, time
sys.path.insert(0, 'repo/scenarios/train-on-halves-of-the-labels-before-buying-more/python/tests')
from lesson_support import experiment, worlds, LESSON

def tie(value):
    return abs((value % 1) - 0.5) < 1e-9

mean = lambda v: sum(v) / len(v)
start = time.time()
for seed in range(10701, 10761):
    e = experiment(seed, 3200, 1000, 5000, 0.5, 600, 8)
    runs = e["runs"]; sizes = sorted(runs); means = [mean(runs[s]) for s in sizes]
    gains = [b - a for a, b in zip(means, means[1:])]
    shipped = runs[sizes[-1]][0] - runs[sizes[-2]][0]
    ties = any(tie(m) for m in means) or any(tie(g) for g in gains)
    differ = (shipped >= 10) != (gains[-1] >= 10)
    if differ and not ties:
        print(seed, "means", " ".join(f"{m / 10:.2f}" for m in means), "| gains", " ".join(f"{g / 10:+.3f}" for g in gains), f"| shipped {shipped / 10:+.1f} | true last {e['last']:+.2f} next {e['next']:+.2f} | halves {runs[1600]}")
print(round(time.time() - start, 1), "s for 60 worlds of the lesson's kind")
