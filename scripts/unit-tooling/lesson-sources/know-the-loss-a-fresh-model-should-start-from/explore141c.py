"""Does the kind of optimizer change what a summed loss does? Plain steps against Adam, and against clipped steps.
Uses its own chances and loss (plain formulas), so that it can run while the lesson files are being changed."""
import math, random, sys
sys.path.insert(0, 'repo/scenarios/know-the-loss-a-fresh-model-should-start-from/python/tests')
from lesson_support import RUN, tickets, scores_of

def chances(scores):
    top = max(scores)
    powers = [math.exp(score - top) for score in scores]
    total = sum(powers)
    return [power / total for power in powers]

def loss(scores, label):
    return -math.log(chances(scores)[label])

def trained(seed, summed=False, how='plain', rate=RUN['rate'], clip=None, steps=RUN['steps']):
    rng = random.Random(seed)
    data = tickets()
    held, rest = data[:RUN['held']], list(data[RUN['held']:])
    outputs, features = RUN['classes'], RUN['features']
    weights = [[rng.gauss(0, RUN['scale']) for _ in range(features)] for _ in range(outputs)]
    m = [[0.0] * features for _ in range(outputs)]
    v = [[0.0] * features for _ in range(outputs)]
    logged, cut = [], 0
    for step in range(steps + 1):
        rows = [rest[int(rng.random() * len(rest))] for _ in range(RUN['batch'])]
        losses = [loss(scores_of(weights, numbers), label) for numbers, label in rows]
        logged.append(sum(losses) if summed else sum(losses) / len(rows))
        if step == steps:
            break
        slope = [[0.0] * features for _ in range(outputs)]
        for numbers, label in rows:
            given = chances(scores_of(weights, numbers))
            for place in range(outputs):
                pull = (given[place] - (1.0 if place == label else 0.0)) / (1 if summed else len(rows))
                for feature in range(features):
                    slope[place][feature] += pull * numbers[feature]
        if clip is not None:
            norm = math.sqrt(sum(value * value for row in slope for value in row))
            if norm > clip:
                cut += 1
                slope = [[value * clip / norm for value in row] for row in slope]
        for place in range(outputs):
            for feature in range(features):
                g = slope[place][feature]
                if how == 'adam':
                    m[place][feature] = 0.9 * m[place][feature] + 0.1 * g
                    v[place][feature] = 0.999 * v[place][feature] + 0.001 * g * g
                    mh, vh = m[place][feature] / (1 - 0.9 ** (step + 1)), v[place][feature] / (1 - 0.999 ** (step + 1))
                    weights[place][feature] -= rate * mh / (math.sqrt(vh) + 1e-8)
                else:
                    weights[place][feature] -= rate * g
    at_end = sum(loss(scores_of(weights, numbers), label) for numbers, label in held) / len(held)
    right = sum(1 for numbers, label in held if max(range(outputs), key=lambda place: scores_of(weights, numbers)[place]) == label)
    return logged[0], at_end, right / len(held), cut

for name, kw in (('plain mean', {}), ('plain sum', dict(summed=True)),
                 ('adam mean 0.01', dict(how='adam', rate=0.01)), ('adam sum 0.01', dict(how='adam', rate=0.01, summed=True)),
                 ('adam mean 0.003', dict(how='adam', rate=0.003)), ('adam sum 0.003', dict(how='adam', rate=0.003, summed=True)),
                 ('plain mean clip 1', dict(clip=1.0)), ('plain sum clip 1', dict(clip=1.0, summed=True)),
                 ('plain mean clip 0.5', dict(clip=0.5)), ('plain sum clip 0.5', dict(clip=0.5, summed=True))):
    outs = [trained(14300 + s, **kw) for s in range(20)]
    print(f'{name:20s} first {outs[0][0]:7.3f} | held-out {min(o[1] for o in outs):.3f} to {max(o[1] for o in outs):.3f} | right {min(o[2] for o in outs)} to {max(o[2] for o in outs)} | steps cut {min(o[3] for o in outs)} to {max(o[3] for o in outs)} of {RUN["steps"]}')
one = trained(14150, how='adam', rate=0.01), trained(14150, how='adam', rate=0.01, summed=True)
print('adam one run mean', [round(x, 6) for x in one[0][:3]], 'sum', [round(x, 6) for x in one[1][:3]])
