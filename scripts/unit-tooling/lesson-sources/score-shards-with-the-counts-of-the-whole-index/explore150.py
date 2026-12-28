"""A seeded world for lesson 150: a keyword index in shards, scored with the counts of a shard or of the whole collection."""
import math, random

PRODUCTS = ["billing", "api", "mobile", "admin"]


def pick(rng, n):
    return int(rng.random() * n)


def world(seed, sizes, by_product=True):
    """Documents as sets of words, in shards. A document belongs to a product; it holds about six of the twenty
    words of its product, sometimes a word of another product, a few general words, and two words of its own."""
    rng = random.Random(seed)
    docs = []
    for product, size in zip(PRODUCTS, sizes):
        for number in range(size):
            words = set()
            for _ in range(6):
                words.add(f"{product}{pick(rng, 20)}")
            for other in PRODUCTS:
                if other != product and rng.random() < 0.25:
                    words.add(f"{other}{pick(rng, 20)}")
            for _ in range(4):
                # general words: a few are very common
                words.add(f"g{int(60 * rng.random() ** 2)}")
            words.add(f"k{product}{number}a")
            words.add(f"k{pick(rng, 400)}")
            docs.append((f"{product}-{number}", product, words))
    if by_product:
        shards = [[d for d in docs if d[1] == product] for product in PRODUCTS]
    else:
        order = list(docs)
        for place in range(len(order) - 1, 0, -1):
            other = pick(rng, place + 1)
            order[place], order[other] = order[other], order[place]
        shards = [[] for _ in PRODUCTS]
        start = 0
        for shard, size in zip(shards, sizes):
            shard.extend(order[start:start + size])
            start += size
    return docs, shards


def counts(docs):
    out = {}
    for name, product, words in docs:
        for word in words:
            out[word] = out.get(word, 0) + 1
    return out


def score(words, query, df, n):
    total = 0.0
    for word in query:
        if word in words:
            total += math.log(1 + n / df[word])
    return total


def search(shards, query, how, k=3):
    all_docs = [d for shard in shards for d in shard]
    global_df, global_n = counts(all_docs), len(all_docs)
    scored = []
    for shard in shards:
        df, n = (counts(shard), len(shard)) if how == "local" else (global_df, global_n)
        for name, product, words in shard:
            s = score(words, query, df, n)
            if s > 0:
                scored.append((-s, name))
    scored.sort()
    return [name for s, name in scored[:k]]


def run(seed, sizes, by_product, queries=400, kind="two"):
    docs, shards = world(seed, sizes, by_product)
    rng = random.Random(seed + 1)
    out = {"local": [0, 0, 0.0], "global": [0, 0, 0.0]}
    changed = 0
    for _ in range(queries):
        name, product, words = docs[pick(rng, len(docs))]
        mine = sorted(w for w in words if w.startswith(product))
        general = sorted(w for w in words if w.startswith("g"))
        cross = sorted(w for w in words if not w.startswith(product) and not w.startswith("g") and not w.startswith("k"))
        if kind == "two":      # a word of the product and a general word
            query = [mine[pick(rng, len(mine))], general[pick(rng, len(general))]]
        elif kind == "three":  # two words of the product and a general word
            query = [mine[pick(rng, len(mine))], mine[pick(rng, len(mine))], general[pick(rng, len(general))]]
        else:                  # any two words of the document that are not its own key
            pool = mine + general + cross
            query = [pool[pick(rng, len(pool))], pool[pick(rng, len(pool))]]
        # relevant: every document that has all the words of the query
        relevant = set(n for n, p, w in docs if all(q in w for q in query))
        tops = {}
        for how in ("local", "global"):
            top = search(shards, query, how)
            tops[how] = top
            out[how][0] += 1 if top and top[0] in relevant else 0
            out[how][1] += sum(1 for n in top if n in relevant)
            out[how][2] += len(relevant)
        changed += 1 if tops["local"] != tops["global"] else 0
    return out, changed


if __name__ == "__main__":
    for label, sizes, by_product in (("by product, equal", [300, 300, 300, 300], True), ("by product, unequal", [600, 300, 200, 100], True), ("at random, equal", [300, 300, 300, 300], False), ("at random, unequal", [600, 300, 200, 100], False)):
        for kind in ("two", "three", "any"):
            out, changed = run(15001, sizes, by_product, kind=kind)
            print(f"{label:22} {kind:6} first right: local {out['local'][0]:3} global {out['global'][0]:3} of 400; relevant in top 3: local {out['local'][1]:4} global {out['global'][1]:4}; lists that differ {changed}")
