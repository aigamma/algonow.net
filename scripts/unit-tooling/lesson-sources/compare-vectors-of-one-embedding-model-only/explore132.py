"""Does the stand-in behave like two embedding models? Measure before the lesson is written. Run from proto132."""
import math, random

DIMS = 24
MODELS = {"old": 31, "new": 37}

def embed(text, model, dims=DIMS):
    vector = [0.0] * dims
    for word in text.lower().split():
        total = 0
        for letter in word:
            total = total * MODELS[model] + ord(letter)
        vector[total % dims] += 1.0
    return vector

def cosine(a, b):
    dot = sum(x * y for x, y in zip(a, b, strict=True))
    na, nb = math.sqrt(sum(x * x for x in a)), math.sqrt(sum(y * y for y in b))
    return dot / (na * nb) if na and nb else 0.0

SYL = ("ka", "lo", "mi", "ret", "sun", "dor", "vel", "tam", "pri", "gan", "hul", "zef", "nok", "bir", "wex", "yot")
def vocabulary(rng, count):
    words = set()
    while len(words) < count:
        words.add("".join(SYL[int(rng.random() * len(SYL))] for _ in range(2 + int(rng.random() * 2))))
    return sorted(words)

def world(seed=13201, chunks=400, questions=200, vocab=600, length=14, share_new=0.2):
    rng = random.Random(seed)
    words = vocabulary(rng, vocab)
    texts = [" ".join(words[int(rng.random() * vocab)] for _ in range(length)) for _ in range(chunks)]
    edited = [rng.random() < share_new for _ in range(chunks)]
    asked = []
    for _ in range(questions):
        target = int(rng.random() * chunks)
        own = texts[target].split()
        picked = [own[int(rng.random() * len(own))] for _ in range(5)] + [words[int(rng.random() * vocab)] for _ in range(2)]
        asked.append((" ".join(picked), target))
    return texts, edited, asked

def rank_of(vectors, query, target):
    scores = [cosine(query, v) for v in vectors]
    return 1 + sum(1 for s in scores if s > scores[target])

def measure(dims=DIMS, **changes):
    texts, edited, asked = world(**changes)
    old = [embed(t, "old", dims) for t in texts]
    new = [embed(t, "new", dims) for t in texts]
    mixed = [new[i] if edited[i] else old[i] for i in range(len(texts))]
    out = {}
    for name, vectors, model in (("all old, query old", old, "old"), ("all new, query new", new, "new"), ("mixed, query new", mixed, "new"), ("all old, query new", old, "new")):
        ranks = [rank_of(vectors, embed(q, model, dims), t) for q, t in asked]
        out[name] = [sum(1 for r in ranks if r == 1), sum(1 for r in ranks if r <= 3)]
    ranks = [(rank_of(mixed, embed(q, "new", dims), t), edited[t]) for q, t in asked]
    out["mixed: target old"] = [sum(1 for r, e in ranks if not e), sum(1 for r, e in ranks if not e and r == 1), sum(1 for r, e in ranks if not e and r <= 3)]
    out["mixed: target new"] = [sum(1 for r, e in ranks if e), sum(1 for r, e in ranks if e and r == 1), sum(1 for r, e in ranks if e and r <= 3)]
    # search only the vectors of the query's model
    only = [(q, t) for q, t in asked]
    found = 0
    for q, t in only:
        if not edited[t]:
            continue
        qv = embed(q, "new", dims)
        scores = [(cosine(qv, mixed[i]), i) for i in range(len(texts)) if edited[i]]
        if max(scores)[1] == t:
            found += 1
    out["only new vectors: target new found first"] = found
    out["edited"] = sum(edited)
    return out

for dims in (16, 24, 64, 256):
    print("dims", dims, measure(dims))
print("other seed", measure(64, seed=13202))
print("same text, two models, cosine:", round(cosine(embed("reset your password on the sign in page", "old"), embed("reset your password on the sign in page", "new")), 3))
