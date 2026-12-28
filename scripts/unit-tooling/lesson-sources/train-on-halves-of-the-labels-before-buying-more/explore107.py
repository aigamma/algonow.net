"""Exploration for lesson 107: a seeded world in which a small student is trained on teacher labels."""
import math, random, sys, time

QUEUES = ["billing", "login", "shipping", "other"]

def world(seed, pool=6400, gold=1000, vocabulary=600, own=60, length=8, signal=0.35, teacher=0.9):
    """Tickets as lists of word numbers. Each queue has `own` words of its own, which overlap with the next queue's;
    a word of a ticket comes from the words of its queue with the chance `signal`, and from all words otherwise.
    The teacher gives the true queue with the chance `teacher`, and one of the others otherwise."""
    rng = random.Random(seed)
    words = list(range(vocabulary))
    owned = []
    for q in range(len(QUEUES)):
        start = q * (own // 2)                  # half of the words of a queue are shared with the next one
        owned.append(words[start:start + own])
    def ticket():
        q = rng.randrange(len(QUEUES))
        text = []
        for _ in range(length):
            if rng.random() < signal:
                text.append(rng.choice(owned[q]))
            else:
                text.append(int(vocabulary * rng.random() ** 2))     # common words are drawn more often
        return text, q
    def labeled(count):
        out = []
        for _ in range(count):
            text, q = ticket()
            label = q
            if rng.random() >= teacher:
                label = rng.choice([other for other in range(len(QUEUES)) if other != q])
            out.append((text, label))
        return out
    return labeled(pool), [ticket() for _ in range(gold)], vocabulary

def train(examples, vocabulary):
    counts = [[1] * vocabulary for _ in QUEUES]          # one for every word, so that no chance is zero
    totals = [vocabulary] * len(QUEUES)
    seen = [1] * len(QUEUES)
    for text, label in examples:
        seen[label] += 1
        for word in text:
            counts[label][word] += 1
            totals[label] += 1
    logs = [[math.log(count / totals[q]) for count in counts[q]] for q in range(len(QUEUES))]
    prior = [math.log(count / sum(seen)) for count in seen]
    return logs, prior

def right(model, gold):
    logs, prior = model
    hits = 0
    for text, q in gold:
        best, best_score = 0, None
        for label in range(len(QUEUES)):
            row = logs[label]
            score = prior[label]
            for word in text:
                score += row[word]
            if best_score is None or score > best_score:
                best, best_score = label, score
        hits += best == q
    return hits

def runs(seed, bought=3200, **kw):
    pool, gold, vocabulary = world(seed, pool=bought * 2, **kw)
    have = pool[:bought]
    out = {}
    for parts in (8, 4, 2, 1):
        size = bought // parts
        out[size] = [right(train(have[start:start + size], vocabulary), gold) for start in range(0, bought, size)]
    nxt = right(train(pool, vocabulary), gold)
    return out, nxt

if __name__ == "__main__":
    for kw in ({}, {"signal": 0.25}, {"signal": 0.25, "vocabulary": 1200, "own": 120}, {"signal": 0.2, "vocabulary": 2000, "own": 200, "length": 10}):
        start = time.time()
        for seed in (10701, 10702, 10703):
            out, nxt = runs(seed, **kw)
            line = "  ".join(f"{size}: {sum(v) / len(v) / 10:.1f} ({(max(v) - min(v)) / 10:.1f})" for size, v in sorted(out.items()))
            print(kw, seed, line, "next", nxt / 10)
        print("   seconds", round(time.time() - start, 2))
