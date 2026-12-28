"""Exploration for lesson 165: soften the training targets (label smoothing), so that a model does not train its
confidence to the limit. A softmax classifier in plain Python on seeded points, with rivals: weight decay, early
stopping on held-out examples, and a temperature fitted on held-out examples after training."""
import math, random, sys, time

K, D = 4, 6

def world(rng, spread=1.15):
    """Class means on a simplex-like layout in D dims; an example is its class mean plus noise."""
    means = [[rng.gauss(0, 1) for _ in range(D)] for _ in range(K)]
    def draw(n):
        out = []
        for _ in range(n):
            label = rng.randrange(K)
            out.append(([m + rng.gauss(0, spread) for m in means[label]] + [1.0], label))
        return out
    return draw

def probabilities(weights, x):
    scores = [sum(w * v for w, v in zip(row, x)) for row in weights]
    top = max(scores)
    exps = [math.exp(s - top) for s in scores]
    total = sum(exps)
    return [e / total for e in exps]

def train(data, smooth=0.0, decay=0.0, steps=400, rate=0.5, watch=None):
    weights = [[0.0] * (D + 1) for _ in range(K)]
    best, best_loss = None, None
    for step in range(steps):
        grads = [[0.0] * (D + 1) for _ in range(K)]
        for x, label in data:
            p = probabilities(weights, x)
            for k in range(K):
                target = smooth / K + (1 - smooth if k == label else 0.0)
                g = p[k] - target
                row = grads[k]
                for j, v in enumerate(x):
                    row[j] += g * v
        for k in range(K):
            for j in range(D + 1):
                weights[k][j] -= rate * (grads[k][j] / len(data) + (decay * weights[k][j] if j < D else 0.0))
        if watch is not None and step % 10 == 9:
            loss = nll(weights, watch)
            if best_loss is None or loss < best_loss:
                best, best_loss = [row[:] for row in weights], loss
    return best if watch is not None else weights

def nll(weights, data, temperature=1.0):
    total = 0.0
    for x, label in data:
        p = probabilities([[w / temperature for w in row] for row in weights], x) if temperature != 1.0 else probabilities(weights, x)
        total -= math.log(max(p[label], 1e-300))
    return total / len(data)

def fit_temperature(weights, data):
    best, best_loss = 1.0, nll(weights, data)
    for step in range(1, 81):
        t = 0.25 * 1.06 ** step
        loss = nll(weights, data, t)
        if loss < best_loss:
            best, best_loss = t, loss
    return best

def told(weights, test, temperature=1.0):
    scaled = [[w / temperature for w in row] for row in weights]
    right = conf = 0.0
    bins = [[0, 0.0, 0] for _ in range(10)]
    loss = 0.0
    for x, label in test:
        p = probabilities(scaled, x)
        top = max(range(K), key=p.__getitem__)
        right += top == label
        conf += p[top]
        b = min(9, int(p[top] * 10))
        bins[b][0] += 1; bins[b][1] += p[top]; bins[b][2] += top == label
        loss -= math.log(max(p[label], 1e-300))
    n = len(test)
    ece = sum(abs(c / m - r / m) * m / n for m, c, r in bins if m)
    return right / n, conf / n, ece, loss / n

def run(seed, n_train=40, runs=40, steps=400):
    rng = random.Random(seed)
    names = ["hard", "smooth 0.05", "smooth 0.1", "smooth 0.2", "decay 0.003", "decay 0.01", "decay 0.03", "early stop (30 + 10)", "temperature (30 + 10)", "smooth 0.1 (30 of 40)"]
    sums = {name: [0.0] * 4 for name in names}
    for _ in range(runs):
        draw = world(rng)
        data, test = draw(n_train), draw(1000)
        part, held = data[:30], data[30:]
        found = {"hard": told(train(data, steps=steps), test), "smooth 0.05": told(train(data, 0.05, steps=steps), test), "smooth 0.1": told(train(data, 0.1, steps=steps), test), "smooth 0.2": told(train(data, 0.2, steps=steps), test),
                 "decay 0.003": told(train(data, decay=0.003, steps=steps), test), "decay 0.01": told(train(data, decay=0.01, steps=steps), test), "decay 0.03": told(train(data, decay=0.03, steps=steps), test),
                 "early stop (30 + 10)": told(train(part, steps=steps, watch=held), test), "smooth 0.1 (30 of 40)": told(train(part, 0.1, steps=steps), test)}
        partial = train(part, steps=steps)
        found["temperature (30 + 10)"] = told(partial, test, fit_temperature(partial, held))
        for name, values in found.items():
            for place, value in enumerate(values):
                sums[name][place] += value
    print(f"seed {seed}, {n_train} examples, {runs} runs, {steps} steps")
    for name in names:
        acc, conf, ece, loss = [value / runs for value in sums[name]]
        print(f"  {name:<24} accuracy {acc:.3f}  confidence {conf:.3f}  gap {conf - acc:+.3f}  ece {ece:.3f}  test loss {loss:.3f}")

start = time.time()
run(16501, runs=int(sys.argv[1]) if len(sys.argv) > 1 else 20)
print(round(time.time() - start, 1), "s")
