"""Dedupe before the teacher, and keep the copies as weights? Measure it with a small student before teaching it."""
import math, random, sys

INTENTS = 6
SHARE = [0.30, 0.25, 0.20, 0.15, 0.07, 0.03]          # the traffic
CANNED = [0.85, 0.50, 0.40, 0.20, 0.10, 0.05]         # how much of each intent's traffic is one of its common texts
COMMON = [6, 12, 14, 16, 10, 6]                       # how many common texts each intent has
V = 400
OWN = 40


def pick(rng, shares):
    u = rng.random()
    total = 0.0
    for place, share in enumerate(shares):
        total += share
        if u < total:
            return place
    return len(shares) - 1


def free_text(rng, intent, length, signal):
    words = []
    for _ in range(length):
        if rng.random() < signal:
            words.append(intent * (OWN // 2) + int(rng.random() * OWN))
        else:
            words.append(int(V * rng.random() ** 2))
    return tuple(words)


def make_world(seed, pool, test, length=6, signal=0.35, teacher=0.92):
    rng = random.Random(seed)
    common = [[free_text(rng, intent, length, signal) for _ in range(COMMON[intent])] for intent in range(INTENTS)]
    zipf = [[1.0 / (rank + 1) for rank in range(COMMON[intent])] for intent in range(INTENTS)]
    zipf = [[w / sum(row) for w in row] for row in zipf]

    def ticket():
        intent = pick(rng, SHARE)
        if rng.random() < CANNED[intent]:
            return common[intent][pick(rng, zipf[intent])], intent
        return free_text(rng, intent, length, signal), intent

    def label(intent):
        if rng.random() < teacher:
            return intent
        return (intent + 1 + int(rng.random() * (INTENTS - 1))) % INTENTS

    pool_rows = [ticket() for _ in range(pool)]
    test_rows = [ticket() for _ in range(test)]
    return pool_rows, test_rows, label


def train(examples):
    counts = [[1.0] * V for _ in range(INTENTS)]
    seen = [1.0] * INTENTS
    for words, lab, weight in examples:
        seen[lab] += weight
        row = counts[lab]
        for word in words:
            row[word] += weight
    logs = []
    for row in counts:
        total = sum(row)
        logs.append([math.log(c / total) for c in row])
    return logs, [math.log(c / sum(seen)) for c in seen]


def accuracy(student, rows):
    logs, prior = student
    hits = 0
    for words, intent in rows:
        best, best_score = 0, None
        for lab in range(INTENTS):
            row = logs[lab]
            score = prior[lab]
            for word in words:
                score += row[word]
            if best_score is None or score > best_score:
                best, best_score = lab, score
        hits += best == intent
    return hits / len(rows)


def run(seed, pool=6000, test=4000, **kw):
    pool_rows, test_rows, label = make_world(seed, pool, test, **kw)
    counts = {}
    truth = {}
    for words, intent in pool_rows:
        counts[words] = counts.get(words, 0) + 1
        truth[words] = intent
    out = {"distinct": len(counts), "top": max(counts.values())}
    full = [(words, label(intent), 1) for words, intent in pool_rows]
    once = {words: label(truth[words]) for words in counts}
    out["A full"] = accuracy(train(full), test_rows)
    out["B dedupe"] = accuracy(train([(w, once[w], 1) for w in counts]), test_rows)
    out["C weights"] = accuracy(train([(w, once[w], counts[w]) for w in counts]), test_rows)
    for cap in (5, 20):
        out[f"D cap {cap}"] = accuracy(train([(w, once[w], min(counts[w], cap)) for w in counts]), test_rows)
    out["D sqrt"] = accuracy(train([(w, once[w], math.sqrt(counts[w])) for w in counts]), test_rows)
    voted = {}
    extra = 0
    for w in counts:
        if counts[w] >= 20:
            votes = [once[w], label(truth[w]), label(truth[w])]
            extra += 2
            best = max(set(votes), key=lambda x: (votes.count(x), -votes.index(x)))
            voted[w] = best if votes.count(best) >= 2 else once[w]
        else:
            voted[w] = once[w]
    out["E vote"] = accuracy(train([(w, voted[w], counts[w]) for w in counts]), test_rows)
    out["extra"] = extra
    out["wrong heavy"] = sum(counts[w] for w in counts if once[w] != truth[w] and counts[w] >= 20)
    out["label mix full"] = [round(sum(1 for w, i in pool_rows if i == k) / len(pool_rows), 3) for k in range(INTENTS)]
    out["label mix distinct"] = [round(sum(1 for w in counts if truth[w] == k) / len(counts), 3) for k in range(INTENTS)]
    return out


kw = {}
for arg in sys.argv[1:]:
    key, value = arg.split("=")
    kw[key] = float(value) if "." in value else int(value)
rows = [run(seed, **kw) for seed in range(30000, 30030)]
print("distinct", sum(r["distinct"] for r in rows) / len(rows), "top count", sum(r["top"] for r in rows) / len(rows), "extra calls", sum(r["extra"] for r in rows) / len(rows))
print("label mix full", rows[0]["label mix full"], "distinct", rows[0]["label mix distinct"])
for key in ("A full", "B dedupe", "C weights", "D cap 5", "D cap 20", "D sqrt", "E vote"):
    values = sorted(r[key] for r in rows)
    print(f"{key:<10} mean {100 * sum(values) / len(values):.2f}  min {100 * values[0]:.2f}  median {100 * values[len(values) // 2]:.2f}  max {100 * values[-1]:.2f}")
print("C under B in", sum(1 for r in rows if r["C weights"] < r["B dedupe"]), "of", len(rows), "| C under A by a point or more in", sum(1 for r in rows if r["C weights"] < r["A full"] - 0.01), "| E under A by a point or more in", sum(1 for r in rows if r["E vote"] < r["A full"] - 0.01))
print("copies under a wrong heavy label (mean)", sum(r["wrong heavy"] for r in rows) / len(rows))
