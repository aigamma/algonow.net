"""The shape over the cap, for a teacher that answers a text the same way every time: skewed and even repeats, a teacher of 0.92 and one that is always right, two pool sizes."""
import math, random, sys
from explore113 import INTENTS, train, accuracy
from explore113b import make_world, wrong

SKEW = [0.85, 0.50, 0.40, 0.20, 0.10, 0.05]
EVEN = [0.35] * 6
CAPS = (1, 2, 3, 5, 10, 20, 50, 100, None)


def run(seed, canned, teacher, pool):
    pool_rows, test_rows, rng = make_world(seed, pool, 4000, canned, teacher=teacher)
    counts, truth = {}, {}
    for words, intent in pool_rows:
        counts[words] = counts.get(words, 0) + 1
        truth[words] = intent
    once = {w: (truth[w] if rng.random() < teacher else wrong(rng, truth[w])) for w in counts}
    out = {}
    for cap in CAPS:
        out[cap] = accuracy(train([(w, once[w], counts[w] if cap is None else min(counts[w], cap)) for w in counts]), test_rows)
    return out


for name, canned in (("skewed", SKEW), ("even", EVEN)):
    for teacher in (0.92, 1.0):
        for pool in (6000, 20000):
            rows = [run(seed, canned, teacher, pool) for seed in range(30000, 30016)]
            means = {cap: 100 * sum(r[cap] for r in rows) / len(rows) for cap in CAPS}
            best = max(CAPS, key=lambda cap: means[cap])
            print(f"{name:<7} teacher {teacher:<4} pool {pool:<6}", "  ".join(f"{'none' if cap is None else cap}: {means[cap]:.1f}" for cap in CAPS), "| best", best,
                  "| a cap of 20 beats none in", sum(1 for r in rows if r[20] > r[None]), "of", len(rows), "and beats 1 in", sum(1 for r in rows if r[20] > r[1]))
