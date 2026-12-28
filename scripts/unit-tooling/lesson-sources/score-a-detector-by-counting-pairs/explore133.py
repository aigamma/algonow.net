"""Measure the rule in a seeded world before the lesson is written. Run from proto133."""
import math, random

def auc(pairs):
    pos = [s for u, s in pairs if u]
    neg = [s for u, s in pairs if not u]
    wins = 0.0
    for p in pos:
        for n in neg:
            wins += 1.0 if p > n else (0.5 if p == n else 0.0)
    return wins / (len(pos) * len(neg))

def accuracy(pairs, threshold):
    return sum(1 for u, s in pairs if (s >= threshold) == u)

def best(pairs):
    out = (-1, None)
    for t in sorted(set(s for u, s in pairs)):
        a = accuracy(pairs, t)
        if a > out[0]:
            out = (a, t)
    return out

def squash(x):
    return 1 / (1 + math.exp(-x))

def world(seed=13301, count=2000, share=0.12, groups=3):
    rng = random.Random(seed)
    rows = []
    for place in range(count):
        urgent = rng.random() < share
        signal = (1.6 if urgent else 0.0)
        a = squash(signal - 0.8 + (rng.random() + rng.random() + rng.random() - 1.5) * 2.4)          # noisy, centred so that 0.5 is a fair threshold
        b = 0.55 * squash(signal - 0.8 + (rng.random() + rng.random() + rng.random() - 1.5) * 1.3)   # sharper, but every score is low
        rows.append((urgent, round(a, 4), round(b, 4)))
    return rows

rows = world()
A = [(u, a) for u, a, b in rows]
B = [(u, b) for u, a, b in rows]
urgent = sum(1 for u, a, b in rows if u)
print("tickets", len(rows), "urgent", urgent)
print("accuracy at 0.5: A", accuracy(A, 0.5), "B", accuracy(B, 0.5), "flag nothing", len(rows) - urgent)
print("AUC: A", round(auc(A), 4), "B", round(auc(B), 4))
half = len(rows) // 2
for name, D in (("A", A), ("B", B)):
    acc, t = best(D[:half])
    print(name, "best threshold on the first half", t, "accuracy there", acc, "on the second half", accuracy(D[half:], t), "of", len(rows) - half, "| at 0.5 on the second half", accuracy(D[half:], 0.5))
    caught = sum(1 for u, s in D[half:] if u and s >= t)
    flagged = sum(1 for u, s in D[half:] if s >= t)
    print("   caught", caught, "of", sum(1 for u, s in D[half:] if u), "flagged", flagged)
print("recall at 0.5: A", sum(1 for u, s in A if u and s >= 0.5), "B", sum(1 for u, s in B if u and s >= 0.5), "of", urgent)
print("AUC after squaring the scores: A", round(auc([(u, s * s) for u, s in A]), 4), "accuracy at 0.5 after squaring", accuracy([(u, s * s) for u, s in A], 0.5))
print("constant score AUC", auc([(u, 0.3) for u, s in A]))
# small samples
rng = random.Random(7)
spread = []
for _ in range(300):
    sample = [B[int(rng.random() * len(B))] for _ in range(40)]
    if 0 < sum(1 for u, s in sample if u) < 40:
        spread.append(auc(sample))
spread.sort()
print("AUC of B on 300 samples of 40 tickets: lowest", round(spread[0], 3), "5th percentile", round(spread[int(0.05 * len(spread))], 3), "median", round(spread[len(spread) // 2], 3), "95th", round(spread[int(0.95 * len(spread))], 3), "n", len(spread))
# precision of the flagged set at recall 0.8 for B, at 12% and at 1% urgent
for share in (0.12, 0.01):
    r = world(seed=13301, count=20000, share=share)
    Bs = sorted(((b, u) for u, a, b in r), reverse=True)
    total = sum(1 for b, u in Bs if u)
    got = 0
    for place, (b, u) in enumerate(Bs, start=1):
        got += u
        if got >= 0.8 * total:
            print("share", share, "AUC B", round(auc([(u, b) for u, a, b in r[:4000]]), 3), "to catch 8 in 10 urgent tickets:", place, "flagged, precision", round(got / place, 3), "urgent", total)
            break
# groups
def grouped(seed=13311, count=1500):
    rng = random.Random(seed)
    rows = []
    for _ in range(count):
        g = int(rng.random() * 3)
        share = (0.05, 0.15, 0.40)[g]
        offset = (-1.2, 0.0, 1.4)[g]
        urgent = rng.random() < share
        s = squash(offset + (0.5 if urgent else 0.0) + (rng.random() + rng.random() + rng.random() - 1.5) * 1.6)
        rows.append((g, urgent, round(s, 4)))
    return rows
g = grouped()
print("groups: pooled AUC", round(auc([(u, s) for q, u, s in g]), 4), "within", [round(auc([(u, s) for q, u, s in g if q == k]), 4) for k in range(3)], "sizes", [sum(1 for q, u, s in g if q == k) for k in range(3)])
wins = pairs = 0.0
for k in range(3):
    pos = [s for q, u, s in g if q == k and u]
    neg = [s for q, u, s in g if q == k and not u]
    for p in pos:
        for n in neg:
            wins += 1.0 if p > n else (0.5 if p == n else 0.0)
    pairs += len(pos) * len(neg)
print("pairs within a group only:", round(wins / pairs, 4), "pairs", int(pairs), "of", sum(1 for q, u, s in g if u) * sum(1 for q, u, s in g if not u))
