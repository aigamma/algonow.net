"""Lesson 168 exploration: a word and its plural brought to one form on both sides of a keyword search."""
import math, random
S = "refund invoice order parcel ticket account password payment coupon device charge receipt voucher subscription shipment reminder document message contact driver filter report setting token card plan seat team label credit".split()
IES = [("policy", "policies"), ("delivery", "deliveries"), ("currency", "currencies"), ("company", "companies"), ("category", "categories"), ("warranty", "warranties"), ("country", "countries"), ("query", "queries"), ("entry", "entries"), ("activity", "activities")]
ES = [("address", "addresses"), ("box", "boxes"), ("tax", "taxes"), ("batch", "batches"), ("wish", "wishes"), ("class", "classes"), ("bonus", "bonuses"), ("process", "processes"), ("inbox", "inboxes"), ("crash", "crashes")]
IE = [("movie", "movies"), ("cookie", "cookies"), ("calorie", "calories"), ("selfie", "selfies")]
ODD = [("child", "children"), ("person", "people"), ("man", "men"), ("foot", "feet"), ("mouse", "mice"), ("analysis", "analyses")]
PAIRS = {"s": [(w, w + "s") for w in S], "ies": IES, "es": ES, "ie": IE, "odd": ODD}
MERGED = [("news", "new"), ("customs", "custom"), ("goods", "good"), ("premises", "premise"), ("means", "mean")]
FILLER = "how to the for your with and change check find where when why can not open close send get set use add remove update cancel new good custom mean premise about from into after before without".split()
def plain(word): return word
def stem(word):
    if len(word) > 4 and word.endswith("ies"): return word[:-3] + "y"
    if len(word) > 3 and word.endswith("s") and not word.endswith(("ss", "us")): return word[:-1]
    return word
def stem2(word):
    if len(word) > 4 and word.endswith("ies"): return word[:-3] + "y"
    if len(word) > 4 and word.endswith(("ses", "xes", "zes", "ches", "shes")): return word[:-2]
    if len(word) > 3 and word.endswith("s") and not word.endswith(("ss", "us")): return word[:-1]
    return word
def harsh(word):
    for ending in ("ization", "ation", "ment", "ness", "ing", "ies", "ity", "ed", "ly", "es", "er", "s", "e", "y"):
        if word.endswith(ending) and len(word) - len(ending) >= 3: return word[:-len(ending)]
    return word
for name, f in (("rule", stem), ("practice", stem2), ("harsh", harsh)):
    print(name, {kind: sum(1 for a, b in pairs if f(a) == f(b)) for kind, pairs in PAIRS.items()}, "of", {kind: len(pairs) for kind, pairs in PAIRS.items()}, "| merged", [(a, b) for a, b in MERGED if f(a) == f(b)])
words = sorted({w for pairs in PAIRS.values() for pair in pairs for w in pair} | {w for pair in MERGED for w in pair} | set(FILLER) | set("status access business series lens bus gas glass police university universe organ organization general generation busy".split()))
for name, f in (("rule", stem), ("practice", stem2), ("harsh", harsh)):
    groups = {}
    for w in words: groups.setdefault(f(w), []).append(w)
    known = {frozenset(p) for pairs in PAIRS.values() for p in pairs}
    extra = [g for g in groups.values() if len(g) > 1 and frozenset(g) not in known]
    print(name, "groups of several words that are no pair of the list:", extra)
def edit1(a, b):
    if a == b: return True
    if abs(len(a) - len(b)) > 1: return False
    if len(a) > len(b): a, b = b, a
    i = 0
    while i < len(a) and a[i] == b[i]: i += 1
    return a[i:] == b[i + 1:] if len(a) < len(b) else a[i + 1:] == b[i + 1:]
def world(seed, pages=300, queries=2000):
    rng = random.Random(seed)
    nouns = [p for kind in ("s", "ies", "es", "ie", "odd") for p in PAIRS[kind]]
    out = []
    for _ in range(pages):
        keys = rng.sample(nouns, 2)
        text = [rng.choice(pair) for pair in keys] + rng.sample(FILLER, 5)
        if rng.random() < 0.15: text.append(rng.choice(MERGED)[0])
        rng.shuffle(text)
        out.append((keys, text))
    asked = []
    for _ in range(queries):
        target = rng.randrange(pages)
        keys, text = out[target]
        query = [rng.choice(pair) for pair in keys]
        if rng.random() < 0.3: query.append(rng.choice([w for w in text if w in FILLER]))
        asked.append((target, query))
    return out, asked
def found(pages, asked, fq, fp, fuzzy=False):
    index = [set(fp(w) for w in text) for keys, text in pages]
    df = {}
    for page in index:
        for w in page: df[w] = df.get(w, 0) + 1
    right = 0
    for target, query in asked:
        best, top = -1.0, None
        for number, page in enumerate(index):
            score = 0.0
            for w in {fq(w) for w in query}:
                if fuzzy:
                    hits = [p for p in page if edit1(w, p)]
                    if hits: score += max(math.log(len(index) / df[p]) for p in hits)
                elif w in page: score += math.log(len(index) / df[w])
            if score > best: best, top = score, number
        right += top == target
    return right / len(asked)
for seed in (16801, 16802):
    pages, asked = world(seed)
    print("seed", seed, {name: round(found(pages, asked, fq, fp, fz), 3) for name, fq, fp, fz in (("shipped", plain, plain, False), ("rule", stem, stem, False), ("query only", stem, plain, False), ("pages only", plain, stem, False), ("practice", stem2, stem2, False), ("harsh", harsh, harsh, False), ("fuzzy", plain, plain, True))})
