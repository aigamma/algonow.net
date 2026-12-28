"""A seeded world for lesson 153: where to put the trials of a learning-rate search.
The lesson's stand-in is a bowl with a steep and a shallow direction; the measurement is a small real model."""
import math, random

def bowl(rate, steps=20, steep=100.0, shallow=1.0):
    w1 = w2 = 1.0
    for _ in range(steps):
        w1 -= rate * steep * w1
        w2 -= rate * shallow * w2
    return 0.5 * (steep * w1 * w1 + shallow * w2 * w2)

def linear(low, high, count):
    return [low + place * (high - low) / (count - 1) for place in range(count)]

def log(low, high, count):
    return [low * (high / low) ** (place / (count - 1)) for place in range(count)]

start = bowl(0.0)
print('start loss', start)
for name, grid in (('linear', linear(1e-5, 1.0, 8)), ('log', log(1e-5, 1.0, 8))):
    losses = [bowl(rate) for rate in grid]
    print(name, ' '.join(f"{rate:.1e}" for rate in grid))
    print('   ', ' '.join(f"{loss:.3g}" for loss in losses))
    top = sum(1 for rate in grid if rate > 0.1)
    worse = sum(1 for loss in losses if loss > start)
    best = min(zip(losses, grid))
    print(f"    in the top power of ten {top}, worse than the start {worse}, best {best[0]:.4f} at {best[1]:.1e}")

# a small real model: logistic regression, full-batch gradient descent, features of a random scale
def problem(rng, n=60, d=4):
    scale = 10 ** rng.uniform(-1.5, 1.5)
    truth = [rng.gauss(0, 1) for _ in range(d)]
    xs, ys = [], []
    for _ in range(n):
        x = [rng.gauss(0, 1) * scale for _ in range(d)]
        z = sum(t * v for t, v in zip(truth, x)) / scale
        ys.append(1 if rng.random() < 1 / (1 + math.exp(-2 * z)) else 0)
        xs.append(x)
    return xs, ys, scale

def loss_of(w, xs, ys):
    total = 0.0
    for x, y in zip(xs, ys):
        z = sum(a * b for a, b in zip(w, x))
        # log(1 + exp(-z)) for y = 1, log(1 + exp(z)) for y = 0, without overflow
        m = -z if y else z
        total += max(m, 0) + math.log1p(math.exp(-abs(m)))
    return total / len(xs)

def fit(rate, xs, ys, steps=50):
    d = len(xs[0])
    w = [0.0] * d
    for _ in range(steps):
        grad = [0.0] * d
        for x, y in zip(xs, ys):
            z = sum(a * b for a, b in zip(w, x))
            p = 1 / (1 + math.exp(-z)) if z > -700 else 0.0
            for k in range(d):
                grad[k] += (p - y) * x[k]
        for k in range(d):
            w[k] -= rate * grad[k] / len(xs)
        if not all(math.isfinite(v) for v in w):
            return float('inf')
    return loss_of(w, xs, ys)

rng = random.Random(15301)
wins = ties = 0
ratios = []
worse_lin = worse_log = 0
bests = []
for trial in range(200):
    xs, ys, scale = problem(rng)
    startloss = math.log(2)
    lin = [fit(rate, xs, ys) for rate in linear(1e-5, 1.0, 8)]
    lg = [fit(rate, xs, ys) for rate in log(1e-5, 1.0, 8)]
    bl, bg = min(lin), min(lg)
    wins += bg < bl - 1e-12
    ties += abs(bg - bl) <= 1e-12
    ratios.append(bl - bg)
    worse_lin += sum(1 for v in lin if not v < startloss)
    worse_log += sum(1 for v in lg if not v < startloss)
    bests.append((min(zip(lin, linear(1e-5, 1.0, 8)))[1], min(zip(lg, log(1e-5, 1.0, 8)))[1]))
ratios.sort()
print('log grid better in', wins, 'of 200; ties', ties, '; median gain in loss', round(ratios[100], 4), '; worst for log', round(ratios[0], 4), 'best', round(ratios[-1], 4))
print('trials no better than the start: linear', worse_lin, 'log', worse_log, 'of', 1600)
import collections
print('best linear rates', collections.Counter(f"{b[0]:.1e}" for b in bests).most_common(8))
print('best log rates', collections.Counter(f"{b[1]:.1e}" for b in bests).most_common(8))
