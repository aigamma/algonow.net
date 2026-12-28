"""A tiny classifier trained from a last layer that was started at several sizes: what the first loss is, and what
a wrong start costs, before any of it is written into a lesson."""
import math, random

def softmax(logits):
    top = max(logits)
    exps = [math.exp(value - top) for value in logits]
    total = sum(exps)
    return [value / total for value in exps]

def loss(logits, label):
    return -math.log(softmax(logits)[label])

def world(seed, examples=600, features=8, classes=3):
    rng = random.Random(seed)
    centers = [[rng.gauss(0, 1) for _ in range(features)] for _ in range(classes)]
    data = []
    for _ in range(examples):
        label = int(rng.random() * classes)
        data.append(([centers[label][f] + rng.gauss(0, 1.5) for f in range(features)], label))
    return data

def logits_of(weights, x):
    return [sum(w * v for w, v in zip(row, x)) for row in weights]

def train(data, scale, seed, steps=400, batch=32, rate=0.1, outputs=3):
    rng = random.Random(seed)
    features = len(data[0][0])
    weights = [[rng.gauss(0, scale) for _ in range(features)] for _ in range(outputs)]
    curve = []
    def mean_loss(rows):
        return sum(loss(logits_of(weights, x), label) for x, label in rows) / len(rows)
    held = data[:200]
    rest = data[200:]
    for step in range(steps + 1):
        rows = [rest[int(rng.random() * len(rest))] for _ in range(batch)]
        if step % 20 == 0 or step < 3:
            curve.append((step, mean_loss(held)))
        grads = [[0.0] * features for _ in range(outputs)]
        for x, label in rows:
            p = softmax(logits_of(weights, x))
            for c in range(outputs):
                g = p[c] - (1.0 if c == label else 0.0)
                for f in range(features):
                    grads[c][f] += g * x[f] / batch
        for c in range(outputs):
            for f in range(features):
                weights[c][f] -= rate * grads[c][f]
    correct = sum(1 for x, label in held if max(range(outputs), key=lambda c: logits_of(weights, x)[c]) == label)
    return curve, correct / len(held)

data = world(14101)
print('ln 3 =', round(math.log(3), 4), 'ln 10 =', round(math.log(10), 4))
for scale in (0.001, 0.01, 0.1, 0.3, 1.0, 3.0):
    curve, acc = train(data, scale, 14150)
    first = curve[0][1]
    under = next((step for step, value in curve if value < math.log(3)), None)
    print(f'scale {scale:5}: first loss {first:.3f} ({first / math.log(3):.2f} times ln 3) | after 100: {dict(curve)[100]:.3f} | after 400: {curve[-1][1]:.3f} | first under ln 3 at step {under} | held-out accuracy {acc:.3f}')
# over several seeds: the spread of the first loss for a small start, and for a large one
for scale in (0.01, 0.1, 1.0, 3.0):
    firsts = [train(data, scale, 14200 + s, steps=0)[0][0][1] for s in range(50)]
    print(f'scale {scale}: first loss over 50 starts from {min(firsts):.3f} to {max(firsts):.3f}')
# ten outputs for three classes
curve, acc = train(data, 0.01, 14150, outputs=10)
print('ten outputs for three classes: first loss', round(curve[0][1], 3))
