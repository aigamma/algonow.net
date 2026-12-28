import pathlib, sys
root = pathlib.Path('scenarios/score-shards-with-the-counts-of-the-whole-index/python').resolve()
sys.path.insert(0, str(root / 'src'))
sys.path.insert(0, str(root / 'tests'))
from lesson_support import PRODUCTS, RUN, SIZES, documents, queries, shards
from whole_counts.solution import complete, counts, search, search_as_shipped, whole

def tally(sizes, by, seed=RUN["seed"]):
    flat = {name: words for name, product, words in documents(sizes, seed)}
    home = {name: product for name, product, words in documents(sizes, seed)}
    index = shards(sizes, by, seed)
    out = {"first": [0, 0], "three": [0, 0], "away": [0, 0], "full": 0}
    for query in queries(sizes, seed):
        query = list(query)
        for place, results in enumerate((search_as_shipped(index, query, 3), search(index, query, 3))):
            out["first"][place] += complete(results[:1], flat, query)
            out["three"][place] += complete(results, flat, query)
            out["away"][place] += 1 if not query[0].startswith(home[results[0][0]]) else 0
        out["full"] += min(3, sum(1 for words in flat.values() if query[0] in words and query[1] in words))
    return out
for sizes in SIZES:
    for by in ("product", "random"):
        print(sizes, by, tally(sizes, by))
print("other seed", tally("equal", "product", RUN["seed"] + 1), tally("equal", "random", RUN["seed"] + 1))
# the counts of a product word: in its own shard and in the others, on average
index = shards("equal", "product")
own = other = pairs = 0
for query in queries("equal"):
    word = query[0]
    for product, docs in index.items():
        size, found = counts(docs, [word])
        if word.startswith(product):
            own += found[word]
        else:
            other += found[word]
    pairs += 1
print("a word of a product is in", own / pairs, "documents of its own shard and in", other / (3 * pairs), "of each other shard, on average")
print("words", sorted(set(len(words) for name, product, words in documents("equal")))[:3], sum(len(words) for name, product, words in documents("equal")) / 1200)
