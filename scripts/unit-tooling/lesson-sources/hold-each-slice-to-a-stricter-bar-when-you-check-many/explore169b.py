"""Lesson 169, second look: eight slices as in the planned lesson data; the cost of the stricter bar by the size of
a slice; a confirmation on a second half; and the lesson's own counts."""
import math, random
from explore169 import p_worse, each_alone, holm, bonferroni, bh, draw, ALPHA

def release(rng, m, n, base, drops, gain):
    return {f"s{s}": draw(rng, n, drops.get(s, base), base + (0 if s in drops else gain)) for s in range(m)}

def confirm(first, second, alpha=ALPHA):
    """Two halves: a slice is flagged when it is under alpha on the first half and again on the second."""
    return [name for name in first if p_worse(*first[name]) <= alpha and p_worse(*second[name]) <= alpha]

def world(seed, m, n, base, drops, gain=0.0, runs=2000):
    rng = random.Random(seed)
    out = {key: [0, 0, 0] for key in ("alone", "bonferroni", "holm", "bh", "halves")}
    pooled = 0
    for _ in range(runs):
        first = release(rng, m, n // 2, base, drops, gain)
        second = release(rng, m, n - n // 2, base, drops, gain)
        counts = {name: (first[name][0] + second[name][0], first[name][1] + second[name][1]) for name in first}
        values = {name: p_worse(l, w) for name, (l, w) in counts.items()}
        real = {f"s{s}" for s in drops}
        for key, got in (("alone", each_alone(values)), ("bonferroni", bonferroni(values)), ("holm", holm(values)), ("bh", bh(values)), ("halves", confirm(first, second))):
            got = set(got)
            out[key][0] += bool(got)
            out[key][1] += len(got & real)
            out[key][2] += bool(got - real)
        pooled += p_worse(sum(l for l, w in counts.values()), sum(w for l, w in counts.values())) <= ALPHA
    out["pooled"] = [pooled, 0, 0]
    return out

if __name__ == "__main__":
    m, base = 8, 0.06
    for n in (300, 600, 1200):
        for label, drops, gain in (("no change", {}, 0.0), ("one slice drops to 12", {3: 0.12}, 0.0), ("three slices drop", {1: 0.12, 4: 0.12, 6: 0.12}, 0.0), ("one drops, the others gain", {3: 0.12}, 0.02)):
            got = world(16901, m, n, base, drops, gain)
            print(f"n {n} | {label}")
            for key, (blocked, found, false) in got.items():
                print(f"  {key:<11} blocked {blocked:5d}   real drops found {found:5d}   a slice without a drop flagged in {false:5d}")
    print(1 - 0.95 ** 8, 0.05 / 8, 0.05 / 7, 0.05 / 6)
    lesson = {"billing": (15, 2), "returns": (5, 6), "login": (12, 2), "shipping": (10, 3), "invoices": (7, 7), "account": (9, 2), "refunds": (4, 9), "other": (6, 5)}
    values = {name: p_worse(*pair) for name, pair in lesson.items()}
    for name in sorted(values, key=values.get):
        print(f"{name:<10}{lesson[name]}  {values[name]:.6f}")
    print(each_alone(values), bonferroni(values), holm(values), bh(values))
