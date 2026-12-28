"""The same tiny classifier with the loss of a batch as a sum and as a mean: what the first loss is, and what the
run comes to."""
import math, random
from explore141 import softmax, loss, world, logits_of

def train(data, seed, summed, steps=400, batch=32, rate=0.1, scale=0.01, outputs=3, shuffled=False):
    rng = random.Random(seed)
    features = len(data[0][0])
    weights = [[rng.gauss(0, scale) for _ in range(features)] for _ in range(outputs)]
    held, rest = data[:200], data[200:]
    if shuffled:
        labels = [label for x, label in rest]
        keyed = sorted((rng.random(), label) for label in labels)
        rest = [(x, keyed[i][1]) for i, (x, label) in enumerate(rest)]
    def held_loss():
        return sum(loss(logits_of(weights, x), label) for x, label in held) / len(held)
    logged = []
    for step in range(steps):
        rows = [rest[int(rng.random() * len(rest))] for _ in range(batch)]
        losses = [loss(logits_of(weights, x), label) for x, label in rows]
        logged.append(sum(losses) if summed else sum(losses) / batch)
        grads = [[0.0] * features for _ in range(outputs)]
        for x, label in rows:
            p = softmax(logits_of(weights, x))
            for c in range(outputs):
                g = p[c] - (1.0 if c == label else 0.0)
                for f in range(features):
                    grads[c][f] += g * x[f] / (1 if summed else batch)
        for c in range(outputs):
            for f in range(features):
                weights[c][f] -= rate * grads[c][f]
    correct = sum(1 for x, label in held if max(range(outputs), key=lambda c: logits_of(weights, x)[c]) == label)
    return logged, held_loss(), correct / len(held), max(abs(w) for row in weights for w in row)

import io, contextlib
data = world(14101)
for name, kwargs in (('mean', dict(summed=False)), ('sum', dict(summed=True)), ('mean, scale 1', dict(summed=False, scale=1.0)), ('mean, ten outputs', dict(summed=False, outputs=10)), ('mean, shuffled labels', dict(summed=False, shuffled=True))):
    logged, held, acc, biggest = train(data, 14150, **kwargs)
    print(f'{name:22s} first logged {logged[0]:8.3f} | logged at 100: {logged[100]:8.3f} last: {logged[-1]:8.3f} | held-out loss {held:.3f} accuracy {acc:.3f} | largest weight {biggest:.2f}')
for rate in (0.1, 0.01, 0.003):
    logged, held, acc, biggest = train(data, 14150, summed=True, rate=rate)
    print(f'sum at rate {rate}: first {logged[0]:.3f} held-out loss {held:.3f} accuracy {acc:.3f} largest weight {biggest:.2f}')
# over 20 seeds
for name, kwargs in (('mean', dict(summed=False)), ('sum', dict(summed=True))):
    outs = [train(data, 14300 + s, **kwargs) for s in range(20)]
    print(name, 'held-out loss from', round(min(o[1] for o in outs), 3), 'to', round(max(o[1] for o in outs), 3), '| accuracy from', min(o[2] for o in outs), 'to', max(o[2] for o in outs), '| first logged from', round(min(o[0][0] for o in outs), 2), 'to', round(max(o[0][0] for o in outs), 2))
