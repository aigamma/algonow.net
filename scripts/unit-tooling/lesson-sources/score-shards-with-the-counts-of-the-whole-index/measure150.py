"""Run with the lesson tree as the working directory: the numbers of the seeded index, with the lesson's functions."""
import pathlib, sys, time
root = pathlib.Path('scenarios/score-shards-with-the-counts-of-the-whole-index/python').resolve()
sys.path.insert(0, str(root / 'src'))
sys.path.insert(0, str(root / 'tests'))
from lesson_support import PRODUCTS, RUN, SIZES, documents, queries, shards
from whole_counts import practice_answer, starter
from whole_counts.solution import complete, counts, search, search_as_shipped, whole

start = time.time()
for sizes in SIZES:
    flat = {name: words for name, product, words in documents(sizes)}
    home = {name: product for name, product, words in documents(sizes)}
    for by in ("product", "random"):
        index = shards(sizes, by)
        first = {"shipped": 0, "rule": 0}
        three = {"shipped": 0, "rule": 0}
        differ = away = relevant = 0
        for query in queries(sizes):
            query = list(query)
            shipped, ruled = search_as_shipped(index, query, 3), search(index, query, 3)
            first["shipped"] += complete(shipped[:1], flat, query)
            first["rule"] += complete(ruled[:1], flat, query)
            three["shipped"] += complete(shipped, flat, query)
            three["rule"] += complete(ruled, flat, query)
            differ += 1 if [name for name, points in shipped] != [name for name, points in ruled] else 0
            # the product whose word is in the query, and the product of the first result as shipped
            product = [p for p in PRODUCTS if query[0].startswith(p)][0]
            away += 1 if home[shipped[0][0]] != product else 0
            relevant += sum(1 for name, words in flat.items() if query[0] in words and query[1] in words)
        print(f"{sizes:8} by {by:8}: sizes {[len(d) for d in index.values()]}; first with every word: shipped {first['shipped']} rule {first['rule']} of {len(queries(sizes))}; in top 3: shipped {three['shipped']} rule {three['rule']} of {3 * len(queries(sizes))}; lists differ {differ}; first of another product as shipped {away}; documents with both words {relevant}")
# the counts of one word in each shard, for the page
index = shards("equal", "product")
query = list(queries("equal")[0])
print("first query:", query, [counts(d, query) for d in index.values()], whole(index, query))
print("results:", search_as_shipped(index, query, 3), search(index, query, 3))
# the practice variation: the best 8 when every shard sends its share of 8, against the best 8 of the index
flat = {name: words for name, product, words in documents("equal")}
same = kept = sent_share = sent_k = 0
for query in queries("equal"):
    query = list(query)
    starter.SENT.clear(); practice_answer.SENT.clear()
    shared = [name for name, points in starter.search(index, query, 8)]
    whole8 = [name for name, points in practice_answer.search(index, query, 8)]
    truth = [name for name, points in search(index, query, 8)]
    assert whole8 == truth
    same += 1 if shared == truth else 0
    kept += len(set(shared) & set(truth))
    sent_share += sum(starter.SENT); sent_k += sum(practice_answer.SENT)
print(f"practice: best 8 with a share of 2 from each shard: the same list for {same} of 400 queries; {kept} of {8 * 400} of the best 8 are kept; results sent: {sent_share} with shares, {sent_k} with k from each")
print('seconds', round(time.time() - start, 1))
