"""Search the hundred runs of the two-weight world for one whose sixteen inline rows say what the 1,200 held-out rows say."""
import random
from world117 import *

RATE, FAR, WITHIN = 0.4, 5.0, 0.1
true = true_of(2)
held = draw(random.Random(BASE + 999), 1200, true)

def lowest(rows, start):
    w = list(start)
    for _ in range(4000):
        g = [0.0, 0.0]
        for features, answer in rows:
            miss = chance(features[0] * w[0] + features[1] * w[1]) - answer
            g[0] += miss * features[0]; g[1] += miss * features[1]
        w = [w[0] - 0.3 * g[0] / len(rows), w[1] - 0.3 * g[1] / len(rows)]
    return w

def edge(value):
    frac = abs(value * 1000 - round(value * 1000))
    return frac > 0.44

found = []
for k in range(100):
    saved = run(BASE + k, true, RATE, far=FAR)
    shown = [[round(a, 2), round(b, 2)] for a, b in saved]
    hl = [loss(w, held) for w in shown]
    h_first = settled(hl, WITHIN)
    if not 3 <= h_first <= 5:
        continue
    h_all, h_last = loss(average(shown), held), hl[-1]
    h_rule = loss(average(shown[h_first:]), held)
    if not (h_all > h_last + 0.02 and h_rule < h_last - 0.01 and h_rule < min(hl)):
        continue
    for v in range(1, 400):
        rows = draw(random.Random(BASE * 10 + v), 16, true)
        ones = sum(answer for _, answer in rows)
        if not 6 <= ones <= 10:
            continue
        vl = [loss(w, rows) for w in shown]
        first = settled(vl, WITHIN)
        if first != h_first:
            continue
        mean = average(shown[first:])
        v_all, v_last, v_rule, v_best = loss(average(shown), rows), vl[-1], loss(mean, rows), min(vl)
        if not (v_all > v_last + 0.03 and v_rule < v_last - 0.015 and v_rule < v_best - 0.003):
            continue
        if vl.index(v_best) == len(vl) - 1 or max(vl[first:]) == v_last:
            continue
        low = lowest(rows, mean)
        if not (0.9 < low[0] < 3.1 and -2.5 < low[1] < -0.3):
            continue
        printed = vl + [v_all, v_rule]
        if any(edge(x) for x in printed) or len({f"{x:.3f}" for x in (v_all, v_last, v_rule, v_best)}) < 4:
            continue
        found.append((k, v, first, vl, v_all, v_rule, v_best, hl, h_all, h_rule, low, shown, rows))
print("found", len(found), "runs", sorted({f[0] for f in found}))
for k, v, first, vl, v_all, v_rule, v_best, hl, h_all, h_rule, low, shown, rows in found[:10]:
    print(f"run {k} rows {v}: settled at {first + 1} | 16 rows: last {vl[-1]:.3f} all {v_all:.3f} rule {v_rule:.3f} best {v_best:.3f} at {vl.index(v_best) + 1} lowest at ({low[0]:.2f},{low[1]:.2f}) {loss(low, rows):.3f}"
          f" | held: last {hl[-1]:.3f} all {h_all:.3f} rule {h_rule:.3f} best {min(hl):.3f}")
    print("    ", " ".join(f"{x:.3f}" for x in vl))
    print("    ", shown)
