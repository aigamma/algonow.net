"""Explore: how the picture changes with the number of weights, and with a slow start."""
import math, random, statistics

def sigmoid(z):
    if z < -60: return 0.0
    if z > 60: return 1.0
    return 1.0 / (1.0 + math.exp(-z))

def true_of(d):
    return [(2.0 / math.sqrt(d)) * (1 if i % 2 == 0 else -1) * (1.0 if i % 3 else 0.6) for i in range(d)]

def draw(rng, count, true, scale=None):
    rows = []
    d = len(true)
    for _ in range(count):
        x = [4 * rng.random() - 2 for _ in range(d)]
        if scale: x = [a * s for a, s in zip(x, scale)]
        z = sum(a * b for a, b in zip(x, true))
        rows.append((x, 1 if rng.random() < sigmoid(z) else 0))
    return rows

def loss(w, rows):
    total = 0.0
    for x, y in rows:
        z = sum(a * b for a, b in zip(x, w))
        z = z if y == 1 else -z
        total += math.log(1 + math.exp(-z)) if z > -30 else -z
    return total / len(rows)

def train(seed, true, steps=500, every=50, rate=0.5, n_train=200, scale=None, start=None):
    rng = random.Random(seed)
    rows = draw(rng, n_train, true, scale)
    d = len(true)
    w = list(start) if start else [0.0] * d
    saved = []
    for step in range(1, steps + 1):
        x, y = rows[int(rng.random() * len(rows))]
        p = sigmoid(sum(a * b for a, b in zip(x, w)))
        w = [wi - rate * (p - y) * xi for wi, xi in zip(w, x)]
        if step % every == 0:
            saved.append(list(w))
    return saved

def average(checkpoints):
    return [sum(c) / len(c) for c in zip(*checkpoints)]

def study(label, d, runs=60, scale=None, **kw):
    true = true_of(d)
    held = draw(random.Random(999), 1500, true, scale)
    val = draw(random.Random(998), 200, true, scale)       # a small set to pick the best checkpoint with
    rec = {k: [] for k in ("last", "tail4", "tail6", "all", "best_hind", "best_val", "floor")}
    wins = {"tail4<last": 0, "tail4<best_val": 0, "all>last": 0, "tail4<all": 0}
    for seed in range(runs):
        saved = train(11700 + seed, true, scale=scale, **kw)
        a = loss(saved[-1], held); b = loss(average(saved[-4:]), held); b6 = loss(average(saved[-6:]), held); c = loss(average(saved), held)
        hind = min(loss(s, held) for s in saved)
        pick = min(saved, key=lambda s: loss(s, val))
        e = loss(pick, held)
        for k, v in (("last", a), ("tail4", b), ("tail6", b6), ("all", c), ("best_hind", hind), ("best_val", e)): rec[k].append(v)
        wins["tail4<last"] += b < a; wins["tail4<best_val"] += b < e; wins["all>last"] += c > a; wins["tail4<all"] += b < c
    floor = loss(true, held)
    print(f"{label:30} " + "  ".join(f"{k} {statistics.mean(v):.4f}" for k, v in rec.items() if v) + f"  floor {floor:.4f}  " + "  ".join(f"{k} {v}" for k, v in wins.items()))

if __name__ == "__main__":
    for d in (2, 6, 20, 50):
        study(f"d={d} rate {1.0/d:.3f}", d, rate=1.0 / d, n_train=100 * d, steps=500, every=50)
    for d in (6, 20):
        study(f"d={d} rate {2.0/d:.3f}", d, rate=2.0 / d, n_train=100 * d, steps=500, every=50)
    # a slow start: far from the answer and a smaller rate, so the loss falls over half the run
    for d in (2, 6):
        study(f"d={d} far start, rate {0.3/d:.3f}", d, rate=0.3 / d, n_train=100 * d, steps=500, every=50, start=[-3.0 if i % 2 == 0 else 3.0 for i in range(d)])
    # one slow direction
    study("d=2 scale (1, 0.25) rate 0.5", 2, rate=0.5, scale=[1.0, 0.25])
    study("d=6 scale slow last 3", 6, rate=1 / 6, n_train=600, scale=[1, 1, 1, 0.25, 0.25, 0.25])
