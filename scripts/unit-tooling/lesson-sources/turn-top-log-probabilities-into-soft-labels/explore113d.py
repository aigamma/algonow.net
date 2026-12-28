"""The cap again, with the test tickets split: the ones that are a repeated text of the pool, and the ones that are new."""
import math, random, sys
from explore113 import INTENTS, train, accuracy
from explore113b import make_world, wrong

SKEW = [0.85, 0.50, 0.40, 0.20, 0.10, 0.05]
EVEN = [0.35] * 6
CAPS = (1, 2, 3, 5, 10, 20, 50, None, "sqrt")


def run(seed, canned, teacher, pool):
    pool_rows, test_rows, rng = make_world(seed, pool, 4000, canned, teacher=teacher)
    counts, truth = {}, {}
    for words, intent in pool_rows:
        counts[words] = counts.get(words, 0) + 1
        truth[words] = intent
    once = {w: (truth[w] if rng.random() < teacher else wrong(rng, truth[w])) for w in counts}
    seen = [row for row in test_rows if counts.get(row[0], 0) > 1]
    new = [row for row in test_rows if counts.get(row[0], 0) <= 1]
    out = {"seen share": len(seen) / len(test_rows)}
    for cap in CAPS:
        def weight(c):
            if cap is None:
                return c
            if cap == "sqrt":
                return math.sqrt(c)
            return min(c, cap)
        student = train([(w, once[w], weight(counts[w])) for w in counts])
        out[cap] = (accuracy(student, test_rows), accuracy(student, seen), accuracy(student, new))
    # the labels of the repeated texts looked up, and the student for the rest
    lookup = sum(1 for w, i in seen if once[w] == i) / len(seen)
    out["lookup"] = lookup
    return out


for name, canned in (("skewed", SKEW), ("even", EVEN)):
    for teacher in (0.92,):
        for pool in (6000, 20000):
            rows = [run(seed, canned, teacher, pool) for seed in range(30000, 30016)]
            share = sum(r["seen share"] for r in rows) / len(rows)
            print(f"--- {name}, teacher {teacher}, pool {pool}: {100 * share:.1f} percent of the test tickets are a repeated text of the pool; looked up, {100 * sum(r['lookup'] for r in rows) / len(rows):.1f} percent of those are right")
            for part, place in (("all", 0), ("repeated", 1), ("new", 2)):
                print(f"    {part:<9}", "  ".join(f"{cap}: {100 * sum(r[cap][place] for r in rows) / len(rows):.1f}" for cap in CAPS))
            best_new = max(CAPS, key=lambda cap: sum(r[cap][2] for r in rows))
            mixed = {cap: sum(r["seen share"] * r["lookup"] + (1 - r["seen share"]) * r[cap][2] for r in rows) / len(rows) for cap in CAPS}
            print("    lookup for the repeated ones and the student for the new ones:", "  ".join(f"{cap}: {100 * mixed[cap]:.1f}" for cap in CAPS), "| best for new tickets:", best_new)
