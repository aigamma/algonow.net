"""Explore: a teacher that favors the first option. One ask in a fixed order, against one ask for every rotation."""
import math, random

LABELS = ["billing", "access", "bug", "other"]

def softmax(scores):
    top = max(scores)
    exps = [math.exp(s - top) for s in scores]
    total = sum(exps)
    return [e / total for e in exps]

def teacher(scores, order, bias):
    """Shares for the positions: the content score of the label at each position, plus what the position adds."""
    return softmax([scores[LABELS.index(label)] + bias[place] for place, label in enumerate(order)])

def shipped(scores, bias):
    return dict(zip(LABELS, teacher(scores, LABELS, bias)))

def rotations(scores, bias, shifts=None):
    total = {label: 0.0 for label in LABELS}
    shifts = shifts if shifts is not None else range(len(LABELS))
    for shift in shifts:
        order = LABELS[shift:] + LABELS[:shift]
        for share, label in zip(teacher(scores, order, bias), order):
            total[label] += share
    return {label: value / len(list(shifts)) for label, value in total.items()}

def one_random(scores, bias, rng):
    order = list(LABELS)
    for place in range(len(order) - 1, 0, -1):
        other = int(rng.random() * (place + 1))
        order[place], order[other] = order[other], order[place]
    return dict(zip(order, teacher(scores, order, bias)))

def two(scores, bias):
    total = {label: 0.0 for label in LABELS}
    for order in (LABELS, LABELS[::-1]):
        for share, label in zip(teacher(scores, order, bias), order):
            total[label] += share
    return {label: value / 2 for label, value in total.items()}

def top(shares):
    return max(LABELS, key=lambda label: shares[label])

def kl(p, q):
    return sum(p[l] * math.log(p[l] / q[l]) for l in LABELS)

def study(bias, n=2000, seed=12501, margin=1.2):
    rng = random.Random(seed)
    out = {"shipped": [0, 0, 0.0, 0.0], "rotations": [0, 0, 0.0, 0.0], "random": [0, 0, 0.0, 0.0], "two": [0, 0, 0.0, 0.0]}
    gold_counts = {l: 0 for l in LABELS}
    for _ in range(n):
        gold = LABELS[int(rng.random() * 4)]
        scores = [2 * rng.random() - 1 for _ in LABELS]
        scores[LABELS.index(gold)] += margin * rng.random() * 2
        truth = dict(zip(LABELS, softmax(scores)))
        gold_counts[top(truth)] += 1
        for name, shares in (("shipped", shipped(scores, bias)), ("rotations", rotations(scores, bias)), ("random", one_random(scores, bias, rng)), ("two", two(scores, bias))):
            out[name][0] += top(shares) == top(truth)
            out[name][1] += top(shares) == "billing"
            out[name][2] += kl(truth, shares)
            out[name][3] += shares["billing"]
    print(f"bias {bias}: the teacher without a bias says billing for {gold_counts['billing']} of {n}")
    for name, (same, billing, k, mass) in out.items():
        print(f"   {name:<10} top label as without bias {same} ({100 * same / n:.1f}%), says billing {billing}, mean share of billing {mass / n:.3f}, mean KL {k / n:.4f}")

for bias in ([0.4, 0, 0, 0], [0.8, 0, 0, 0], [1.2, 0, 0, 0], [0.8, 0.4, 0.2, 0.0]):
    study(bias)
