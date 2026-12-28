"""Two teachers (one that answers a text the same way every time, one that samples), a few calls for a frequent text, caps on the weight, and a milder world."""
import math, random, sys
from explore113 import INTENTS, SHARE, COMMON, V, OWN, pick, free_text, train, accuracy
import explore113


def make_world(seed, pool, test, canned, length=6, signal=0.35, teacher=0.92):
    rng = random.Random(seed)
    common = [[free_text(rng, intent, length, signal) for _ in range(COMMON[intent])] for intent in range(INTENTS)]
    zipf = [[1.0 / (rank + 1) for rank in range(COMMON[intent])] for intent in range(INTENTS)]
    zipf = [[w / sum(row) for w in row] for row in zipf]

    def ticket():
        intent = pick(rng, SHARE)
        if rng.random() < canned[intent]:
            return common[intent][pick(rng, zipf[intent])], intent
        return free_text(rng, intent, length, signal), intent

    pool_rows = [ticket() for _ in range(pool)]
    test_rows = [ticket() for _ in range(test)]
    return pool_rows, test_rows, rng


def wrong(rng, intent):
    return (intent + 1 + int(rng.random() * (INTENTS - 1))) % INTENTS


def majority(votes):
    best, best_count = None, 0
    for vote in votes:
        count = votes.count(vote)
        if count > best_count:
            best, best_count = vote, count
    return best


def run(seed, canned, fixed, pool=6000, test=4000, teacher=0.92):
    pool_rows, test_rows, rng = make_world(seed, pool, test, canned, teacher=teacher)
    counts, truth = {}, {}
    for words, intent in pool_rows:
        counts[words] = counts.get(words, 0) + 1
        truth[words] = intent
    fixed_label = {}

    def label(words):
        if fixed:
            if words not in fixed_label:
                fixed_label[words] = truth[words] if rng.random() < teacher else wrong(rng, truth[words])
            return fixed_label[words]
        return truth[words] if rng.random() < teacher else wrong(rng, truth[words])

    out = {"distinct": len(counts), "repeated": sum(1 for w in counts if counts[w] > 1), "copies of repeated": sum(counts[w] for w in counts if counts[w] > 1)}
    once = {w: label(w) for w in counts}
    out["A full"] = accuracy(train([(w, label(w), 1) for w, i in pool_rows]), test_rows)
    out["B dedupe"] = accuracy(train([(w, once[w], 1) for w in counts]), test_rows)
    out["C weights"] = accuracy(train([(w, once[w], counts[w]) for w in counts]), test_rows)
    for cap in (5, 20, 100):
        out[f"D cap {cap}"] = accuracy(train([(w, once[w], min(counts[w], cap)) for w in counts]), test_rows)
    for most in (3, 5, 9):
        calls = 0
        labels = {}
        for w in counts:
            asks = min(counts[w], most)
            calls += asks
            labels[w] = majority([once[w]] + [label(w) for _ in range(asks - 1)])
        out[f"F calls {most}"] = accuracy(train([(w, labels[w], counts[w]) for w in counts]), test_rows)
        out[f"F calls {most} n"] = calls
    out["heavy wrong copies"] = sum(counts[w] for w in counts if once[w] != truth[w] and counts[w] >= 20)
    return out


SKEW = [0.85, 0.50, 0.40, 0.20, 0.10, 0.05]
EVEN = [0.35, 0.35, 0.35, 0.35, 0.35, 0.35]
for name, canned in (("skewed", SKEW), ("even", EVEN)):
    for fixed in (True, False):
        rows = [run(seed, canned, fixed) for seed in range(30000, 30024)]
        print(f"--- repeats {name}; teacher {'answers a text the same way every time' if fixed else 'samples'}; distinct {sum(r['distinct'] for r in rows) / len(rows):.0f}, repeated texts {sum(r['repeated'] for r in rows) / len(rows):.0f} with {sum(r['copies of repeated'] for r in rows) / len(rows):.0f} copies")
        for key in ("A full", "B dedupe", "C weights", "D cap 5", "D cap 20", "D cap 100", "F calls 3", "F calls 5", "F calls 9"):
            values = sorted(r[key] for r in rows)
            extra = f"  calls {sum(r[key + ' n'] for r in rows) / len(rows):.0f}" if key.startswith("F") else ""
            print(f"    {key:<10} mean {100 * sum(values) / len(values):.2f}  min {100 * values[0]:.2f}  max {100 * values[-1]:.2f}{extra}")
        print("    C equal to A in", sum(1 for r in rows if r["C weights"] == r["A full"]), "of", len(rows), "| C under A by a point or more in", sum(1 for r in rows if r["C weights"] < r["A full"] - 0.01), "| B under A by", round(100 * sum(r["A full"] - r["B dedupe"] for r in rows) / len(rows), 2))
