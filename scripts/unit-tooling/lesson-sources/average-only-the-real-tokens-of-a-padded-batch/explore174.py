"""Explore: documents embedded in padded batches, queries alone. Mean over every position against mean over the real tokens."""
import math, random, statistics

D = 12

def unit(v):
    n = math.sqrt(sum(x * x for x in v))
    return [x / n for x in v]

def cos(a, b):
    return sum(x * y for x, y in zip(a, b)) / (math.sqrt(sum(x * x for x in a)) * math.sqrt(sum(y * y for y in b)))

def world(seed, docs=600, noise=1.2):
    rng = random.Random(seed)
    pad = [rng.gauss(0, 1) for _ in range(D)]
    made = []
    for number in range(docs):
        topic = [rng.gauss(0, 1) for _ in range(D)]
        length = rng.choice([3, 4, 5, 6, 8, 10, 14, 20, 30, 45])
        tokens = [[t + rng.gauss(0, noise) for t in topic] for _ in range(length)]
        query = [[t + rng.gauss(0, noise) for t in topic] for _ in range(rng.randint(3, 6))]
        made.append((number, tokens, query))
    return pad, made

def mean(vectors):
    return [sum(col) / len(vectors) for col in zip(*vectors)]

def embed(batch, pad, masked):
    longest = max(len(tokens) for number, tokens, query in batch)
    out = []
    for number, tokens, query in batch:
        if masked:
            out.append((number, mean(tokens)))
        else:
            out.append((number, mean(tokens + [pad] * (longest - len(tokens)))))
    return out

def index(made, pad, masked, size=16, order=None):
    rows = made if order is None else sorted(made, key=order)
    vectors = {}
    pads = 0
    slots = 0
    for start in range(0, len(rows), size):
        batch = rows[start:start + size]
        longest = max(len(tokens) for number, tokens, query in batch)
        pads += sum(longest - len(tokens) for number, tokens, query in batch)
        slots += longest * len(batch)
        for number, vector in embed(batch, pad, masked):
            vectors[number] = vector
    return vectors, pads, slots

def recall(made, vectors, score=cos):
    hits = 0
    by_len = {}
    for number, tokens, query in made:
        q = mean(query)
        best = max(vectors, key=lambda other: score(q, vectors[other]))
        hit = best == number
        hits += hit
        by_len.setdefault(len(tokens), [0, 0])
        by_len[len(tokens)][0] += hit
        by_len[len(tokens)][1] += 1
    return hits, {length: f"{h}/{n}" for length, (h, n) in sorted(by_len.items())}

if __name__ == "__main__":
    for seed in (17401, 17402):
        pad, made = world(seed)
        for name, masked, order, size in (("shipped", False, None, 16), ("rule", True, None, 16), ("shipped, sorted by length", False, lambda row: len(row[1]), 16), ("shipped, one at a time", False, None, 1), ("shipped, batches of 64", False, None, 64)):
            vectors, pads, slots = index(made, pad, masked, size, order)
            hits, by_len = recall(made, vectors)
            print(seed, name, "recall@1", hits, "of", len(made), "pads", pads, "of", slots, "slots", by_len)
        zero = [0.0] * D
        vectors, pads, slots = index(made, zero, False)
        print(seed, "shipped with pad vectors of zero: cosine", recall(made, vectors)[0], "dot", recall(made, vectors, score=lambda a, b: sum(x * y for x, y in zip(a, b)))[0], "rule dot", recall(made, index(made, pad, True)[0], score=lambda a, b: sum(x * y for x, y in zip(a, b)))[0])
