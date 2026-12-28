import sys
sys.path.insert(0, 'repo/scenarios/train-on-halves-of-the-labels-before-buying-more/python/tests')
sys.path.insert(0, 'repo/scenarios/train-on-halves-of-the-labels-before-buying-more/python/src')
from lesson_support import worlds
from label_curve.solution import gains
W = worlds()
mean = lambda v: sum(v) / len(v)
nxt = [w["next"] for w in W]
G = [[g for _, _, g in gains(w["runs"])] for w in W]
fore = {
 'the last gain': [g[2] for g in G],
 'the mean of the three gains (a straight line over the doublings)': [mean(g) for g in G],
 'the bend carried on: last times last over the one before': [g[2] * g[2] / g[1] if g[1] > 0 else g[2] for g in G],
 'the bend carried on, never more than the last': [max(0.0, min(g[2], g[2] * g[2] / g[1])) if g[1] > 0 else max(0.0, g[2]) for g in G],
 'three quarters of the last gain': [0.75 * g[2] for g in G],
}
for name, f in fore.items():
    err = [abs(a - n) for a, n in zip(f, nxt)]
    print(f"{name}: off by {mean(err):.3f} on average, by a point or more in {sum(e >= 1 for e in err)}, largest {max(err):.2f}; mean forecast {mean(f):+.2f} against a true {mean(nxt):+.2f}")
