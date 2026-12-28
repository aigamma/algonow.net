import collections, sys, random, hashlib
sys.path.insert(0, 'repo/scenarios/name-chunks-by-content-not-by-position/python/src')
sys.path.insert(0, 'repo/scenarios/name-chunks-by-content-not-by-position/python/tests')
from lesson_support import corpus, id_word_by_word, verdict_by_search, CORPUS
from chunk_ids.solution import DOCUMENT, BEFORE, AFTER, GOLD, id_shipped, id_by_content, index, check, review, count
from chunk_ids import practice_answer
docs = corpus()
changed = sum(1 for n, b, a, g in docs if b != a)
moved_docs = sum(1 for n, b, a, g in docs if any(i < len(a) and a[i] != b[i] for i in range(len(b))) or len(a) != len(b))
chunks = sum(len(b) for n, b, a, g in docs)
print('documents', len(docs), 'changed', changed, 'chunks before', chunks, 'after', sum(len(a) for n, b, a, g in docs))
tot = {name: collections.Counter() for name in ('shipped', 'content')}
disagree = 0
for name, before, after, gold in docs:
    pairs = [(f"q{place}", place) for place in gold]
    for label, make, by_place in (('shipped', id_shipped, True), ('content', id_by_content, False)):
        rows = review(name, before, after, pairs, make)
        for (gid, status), place in zip(rows, gold):
            tot[label][status] += 1
            if status != verdict_by_search(place, before, after, by_place): disagree += 1
print('gold', sum(tot['shipped'].values()), 'shipped', dict(tot['shipped']), 'content', dict(tot['content']), 'disagreements with search', disagree)
# ids unique within corpus? and oracle agreement
allids = collections.Counter(); bad = 0
for name, before, after, gold in docs:
    for text in before + after:
        i = id_by_content(name, 0, text)
        if i != id_word_by_word(name, text): bad += 1
    for i in set(id_by_content(name, 0, t) for t in before): allids[i] += 1
print('id oracle mismatches', bad, 'distinct ids', len(allids), 'of', chunks)
# short hashes collide
rng = random.Random(6602)
texts = [f"text number {i} {rng.random()}" for i in range(200000)]
for length in (4, 6, 8, 12):
    seen = set(); coll = 0
    for t in texts:
        h = hashlib.sha256(t.encode()).hexdigest()[:length]
        if h in seen: coll += 1
        seen.add(h)
    print('hex chars', length, 'collisions among 200,000 texts', coll)
# in a document of 40 chunks, with 4 hex: collisions? within-doc
