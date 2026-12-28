"""Explore: does an average of the last checkpoints beat the last checkpoint, in a seeded world?"""
import math, random, statistics, sys

TRUE = (1.6, -1.1)

def sigmoid(z):
    return 1.0 / (1.0 + math.exp(-z))

def draw(rng, count, true=TRUE):
    rows = []
    for _ in range(count):
        x1 = round(4 * rng.random() - 2, 1)
        x2 = round(4 * rng.random() - 2, 1)
        p = sigmoid(true[0] * x1 + true[1] * x2)
        rows.append((x1, x2, 1 if rng.random() < p else 0))
    return rows

def loss(w, rows):
    total = 0.0
    for x1, x2, y in rows:
        z = w[0] * x1 + w[1] * x2
        total += math.log(1 + math.exp(-z)) if y == 1 else math.log(1 + math.exp(z))
    return total / len(rows)

def train(seed, steps=500, every=50, rate=0.5, batch=1, n_train=200, decay=False, every_step=False):
    rng = random.Random(seed)
    rows = draw(rng, n_train)
    w = [0.0, 0.0]
    saved = []
    for step in range(1, steps + 1):
        g = [0.0, 0.0]
        for _ in range(batch):
            x1, x2, y = rows[int(rng.random() * len(rows))]
            p = sigmoid(w[0] * x1 + w[1] * x2)
            g[0] += (p - y) * x1
            g[1] += (p - y) * x2
        lr = rate * (1 - (step - 1) / steps) if decay else rate
        w = [w[0] - lr * g[0] / batch, w[1] - lr * g[1] / batch]
        if step % every == 0 or every_step:
            saved.append(list(w))
    return saved, rows

def average(checkpoints):
    out = []
    for column in zip(*checkpoints):
        out.append(sum(column) / len(column))
    return out

def study(label, runs=100, **kw):
    held = draw(random.Random(999), 2000)
    last, tail, everything, best, wins_last, wins_best, all_worse = [], [], [], [], 0, 0, 0
    for seed in range(runs):
        saved, _ = train(11700 + seed, **kw)
        a = loss(saved[-1], held)
        b = loss(average(saved[-4:]), held)
        c = loss(average(saved), held)
        d = min(loss(s, held) for s in saved)
        last.append(a); tail.append(b); everything.append(c); best.append(d)
        wins_last += b < a
        wins_best += b < d
        all_worse += c > a
    floor = loss(TRUE, held)
    print(f"{label:34} last {statistics.mean(last):.4f} (sd {statistics.pstdev(last):.4f})  tail4 {statistics.mean(tail):.4f} (sd {statistics.pstdev(tail):.4f})"
          f"  all {statistics.mean(everything):.4f}  best single {statistics.mean(best):.4f}  true {floor:.4f}"
          f"  tail<last {wins_last}  tail<best {wins_best}  all>last {all_worse}")

if __name__ == "__main__":
    study("rate 0.5 batch 1")
    study("rate 0.2 batch 1", rate=0.2)
    study("rate 1.0 batch 1", rate=1.0)
    study("rate 0.5 batch 4", batch=4)
    study("rate 0.5 batch 1 decay", decay=True)
    study("rate 0.5 batch 1, 1000 steps/100", steps=1000, every=100)
    held = draw(random.Random(999), 2000)
    for k in (1, 2, 3, 4, 5, 6, 8, 10):
        got = []
        for seed in range(100):
            saved, _ = train(11700 + seed)
            got.append(loss(average(saved[-k:]), held))
        print("last", k, round(statistics.mean(got), 4))
    # consecutive steps in place of spaced checkpoints
    got4, got200 = [], []
    for seed in range(100):
        saved, _ = train(11700 + seed, every_step=True)
        got4.append(loss(average(saved[-4:]), held))
        got200.append(loss(average(saved[-200:]), held))
    print("last 4 single steps", round(statistics.mean(got4), 4), "| last 200 single steps", round(statistics.mean(got200), 4))
