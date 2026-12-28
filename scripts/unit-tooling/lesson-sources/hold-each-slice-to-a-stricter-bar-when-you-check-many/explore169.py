"""Lesson 169, first look: a release gate that tests each of m slices at 5% and blocks when any fails,
against Holm's step-down, Bonferroni, Benjamini-Hochberg, and one test on the pooled set."""
import math, random, sys

ALPHA = 0.05

def p_worse(lost, won):
    changed = lost + won
    total = 0
    for k in range(lost, changed + 1):
        total += math.comb(changed, k)
    return total / 2 ** changed

def each_alone(values, alpha=ALPHA):
    return [name for name, p in values.items() if p <= alpha]

def holm(values, alpha=ALPHA):
    flagged, still = [], len(values)
    for name in sorted(values, key=values.get):
        if values[name] > alpha / still:
            break
        flagged.append(name)
        still -= 1
    return flagged

def bonferroni(values, alpha=ALPHA):
    return [name for name, p in values.items() if p <= alpha / len(values)]

def bh(values, alpha=ALPHA):
    names = sorted(values, key=values.get)
    last = 0
    for k, name in enumerate(names, 1):
        if values[name] <= alpha * k / len(names):
            last = k
    return names[:last]

def draw(rng, n, lose, win):
    lost = won = 0
    for _ in range(n):
        u = rng.random()
        if u < lose:
            lost += 1
        elif u < lose + win:
            won += 1
    return lost, won

def world(seed, m, n, base, drops, gain=0.0, runs=2000):
    """runs releases; each has m slices of n questions. A question changes with chance base each way; in the slices of
    drops the chance of a loss is the given one. gain adds to the chance of a win in every slice not in drops."""
    rng = random.Random(seed)
    out = {"alone": [0, 0, 0], "holm": [0, 0, 0], "bonferroni": [0, 0, 0], "bh": [0, 0, 0], "pooled": [0, 0, 0]}
    for _ in range(runs):
        counts = {}
        for s in range(m):
            counts[f"s{s}"] = draw(rng, n, drops.get(s, base), base + (0 if s in drops else gain))
        values = {name: p_worse(l, w) for name, (l, w) in counts.items()}
        real = {f"s{s}" for s in drops}
        for key, rule in (("alone", each_alone), ("holm", holm), ("bonferroni", bonferroni), ("bh", bh)):
            got = set(rule(values))
            out[key][0] += bool(got)                 # the release is blocked
            out[key][1] += len(got & real)           # real drops found
            out[key][2] += bool(got - real)          # a slice with no drop is flagged
        blocked = p_worse(sum(l for l, w in counts.values()), sum(w for l, w in counts.values())) <= ALPHA
        out["pooled"][0] += blocked
    return out

if __name__ == "__main__":
    m, n, base = 12, 300, 0.06
    print("checks of the test:", p_worse(9, 4), p_worse(0, 0), p_worse(3, 0), p_worse(0, 3), 1 - 0.95 ** 12)
    for label, drops, gain in (("no change", {}, 0.0), ("one slice drops", {3: 0.12}, 0.0), ("three slices drop", {1: 0.12, 5: 0.12, 9: 0.12}, 0.0),
                               ("one drops, the others gain", {3: 0.12}, 0.02), ("one slice drops hard", {3: 0.16}, 0.0)):
        got = world(16901, m, n, base, drops, gain)
        print(label)
        for key, (blocked, found, false) in got.items():
            print(f"  {key:<11} blocked {blocked:5d} of 2000   real drops found {found:5d}   a slice without a drop flagged {false:5d}")
