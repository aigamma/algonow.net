"""Lesson 153, second look: a small real model whose best learning rate is not known to a power of ten.
Least squares by gradient descent, with features of a seeded scale."""
import math, random

def linear(low, high, count):
    return [low + place * (high - low) / (count - 1) for place in range(count)]

def log(low, high, count):
    return [low * (high / low) ** (place / (count - 1)) for place in range(count)]

def problem(rng, n=30, d=3, low_power=-0.4, high_power=2.4):
    scale = 10 ** rng.uniform(low_power, high_power)
    truth = [rng.gauss(0, 1) / scale for _ in range(d)]
    xs = [[rng.gauss(0, 1) * scale for _ in range(d)] for _ in range(n)]
    ys = [sum(t * v for t, v in zip(truth, x)) + rng.gauss(0, 0.1) for x in xs]
    return xs, ys, scale

def loss_of(w, xs, ys):
    return sum((sum(a * b for a, b in zip(w, x)) - y) ** 2 for x, y in zip(xs, ys)) / (2 * len(xs))

def fit(rate, xs, ys, steps=30):
    d = len(xs[0])
    w = [0.0] * d
    for _ in range(steps):
        grad = [0.0] * d
        for x, y in zip(xs, ys):
            err = sum(a * b for a, b in zip(w, x)) - y
            for k in range(d):
                grad[k] += err * x[k]
        for k in range(d):
            w[k] -= rate * grad[k] / len(xs)
        if not all(math.isfinite(v) and abs(v) < 1e100 for v in w):
            return float('inf')
    return loss_of(w, xs, ys)

def run(seed, count=8, problems=200, low=1e-5, high=1.0, lp=-0.4, hp=2.4):
    rng = random.Random(seed)
    halved = {'linear': 0, 'log': 0}
    tenth = {'linear': 0, 'log': 0}
    worse = {'linear': 0, 'log': 0}
    wins = ties = 0
    gains = []
    for _ in range(problems):
        xs, ys, scale = problem(rng, low_power=lp, high_power=hp)
        start = loss_of([0.0] * len(xs[0]), xs, ys)
        best = {}
        for name, grid in (('linear', linear(low, high, count)), ('log', log(low, high, count))):
            losses = [fit(rate, xs, ys) for rate in grid]
            best[name] = min(losses)
            halved[name] += best[name] <= start / 2
            tenth[name] += best[name] <= start / 10
            worse[name] += sum(1 for v in losses if not v < start)
        wins += best['log'] < best['linear']
        ties += best['log'] == best['linear']
        gains.append(best['linear'] / start - best['log'] / start)
    gains.sort()
    print(f"seed {seed} count {count} range {low:g}..{high:g} scale 10^[{lp},{hp}]: log better in {wins}, same {ties}, of {problems}")
    print(f"   best trial at most half the start loss: linear {halved['linear']}, log {halved['log']}; at most a tenth: linear {tenth['linear']}, log {tenth['log']}")
    print(f"   trials no better than the start: linear {worse['linear']}, log {worse['log']} of {problems * count}; median gain {gains[len(gains) // 2]:.3f}")

run(15301, count=6)
run(15302, count=6)
run(15301, count=11)
run(15301, count=16)
# the range is one power of ten, and the best rate is known to lie in it
run(15301, low=0.1, high=1.0, lp=-0.4, hp=0.1)
