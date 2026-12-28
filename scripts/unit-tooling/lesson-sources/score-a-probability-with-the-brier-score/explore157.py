"""Lesson 157, before anything is written: three scores for a probability, on the small example and in a made-up
world. The functions here are the ones the lesson is planned to have."""
import math
import random


def brier(said, urgent):
    total = 0.0
    for p, u in zip(said, urgent, strict=True):
        total += (p - u) ** 2
    return total / len(said)


def accuracy(said, urgent, bar=0.5):
    right = 0
    for p, u in zip(said, urgent, strict=True):
        right += (p >= bar) == (u == 1)
    return right / len(said)


def parts(said, urgent):
    groups = {}
    for p, u in zip(said, urgent, strict=True):
        groups.setdefault(p, []).append(u)
    share = sum(urgent) / len(urgent)
    off = 0.0
    apart = 0.0
    for p, outcomes in groups.items():
        came = sum(outcomes) / len(outcomes)
        off += len(outcomes) * (p - came) ** 2
        apart += len(outcomes) * (came - share) ** 2
    return off / len(said), apart / len(said), share * (1 - share)


URGENT = [1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 1]
MODELS = {
    "flat": [0.3] * 12,
    "bold": [0.99, 0.99, 0.99, 0.99, 0.01, 0.01, 0.01, 0.01, 0.01, 0.01, 0.01, 0.01],
    "careful": [0.8] * 4 + [0.4] + [0.05] * 6 + [0.4],
}
print("small example")
for name, said in MODELS.items():
    off, apart, base = parts(said, URGENT)
    print(f"  {name:<8} acc {accuracy(said, URGENT):.3f}  off {off:.4f}  apart {apart:.4f}  base {base:.4f}  brier {brier(said, URGENT):.4f}  sum {off - apart + base:.4f}  skill {1 - brier(said, URGENT) / base:.3f}")
print("  doc example of scikit-learn:", brier([0.1, 0.9, 0.8, 0.3], [0, 1, 1, 0]))

print("what a model that believes 0.70 should say: the squared error it expects, and the absolute error")
for p in (0.5, 0.6, 0.7, 0.8, 0.9, 1.0):
    print(f"  says {p:.2f}: squared {0.7 * (1 - p) ** 2 + 0.3 * p ** 2:.3f}  absolute {0.7 * (1 - p) + 0.3 * p:.3f}")


def world(rng, n=400):
    urgent, careful, bold, shy = [], [], [], []
    for _ in range(n):
        q = min(0.98, max(0.02, rng.betavariate(0.6, 1.4)))
        urgent.append(1 if rng.random() < q else 0)
        belief = min(0.95, max(0.05, q + rng.gauss(0, 0.08)))
        step = round(round(belief * 20) / 20, 2)
        careful.append(step)
        bold.append(0.99 if step >= 0.5 else 0.01)
        shy.append(round(0.5 + 0.4 * (step - 0.5), 2))
    return urgent, {"flat": [0.3] * n, "bold": bold, "careful": careful, "shy": shy}


def run(seed, evaluations=300, n=400):
    rng = random.Random(seed)
    wins = {"accuracy": {}, "off": {}, "brier": {}}
    sums = {}
    for _ in range(evaluations):
        urgent, models = world(rng, n)
        scores = {}
        for name, said in models.items():
            off, apart, base = parts(said, urgent)
            b = brier(said, urgent)
            assert math.isclose(off - apart + base, b, abs_tol=1e-12), (name, off - apart + base, b)
            order = sorted(range(n), key=lambda i: -said[i])
            paged = sum(urgent[i] for i in order[: n // 5])
            staff = abs(sum(said) - sum(urgent))
            scores[name] = (accuracy(said, urgent), off, b, apart, paged, staff, base)
            row = sums.setdefault(name, [0.0] * 7)
            for i, value in enumerate(scores[name]):
                row[i] += value
        best_acc = max(s[0] for s in scores.values())
        for name, s in scores.items():
            if s[0] == best_acc:
                wins["accuracy"][name] = wins["accuracy"].get(name, 0) + 1
        for metric, place in (("off", 1), ("brier", 2)):
            name = min(scores, key=lambda k: scores[k][place])
            wins[metric][name] = wins[metric].get(name, 0) + 1
    print("seed", seed, "wins", wins)
    for name, row in sums.items():
        print(f"  {name:<8} acc {row[0] / evaluations:.4f}  off {row[1] / evaluations:.4f}  brier {row[2] / evaluations:.4f}  apart {row[3] / evaluations:.4f}  paged urgent {row[4] / evaluations:.1f} of {n // 5}  staffing off by {row[5] / evaluations:.1f}  base {row[6] / evaluations:.4f}")


run(15701)
run(15702)
