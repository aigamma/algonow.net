"""The trace that the animation must replay, derived from the lesson files:
the counts of every shard and of the whole index, the score that every
document gets with each of them, the best three of both searches, and
what both versions of the practice variation give and send."""
from whole_counts import practice_answer, starter
from whole_counts.solution import QUERY, SHARDS, complete, counts, score, search, search_as_shipped, whole


def derive_trace():
    index = {}
    for documents in SHARDS.values():
        index.update(documents)
    total, found = whole(SHARDS, QUERY)
    shards = []
    for shard, documents in SHARDS.items():
        size, here = counts(documents, QUERY)
        shards.append({"name": shard, "total": size, "found": here,
                       "documents": [{"name": name, "words": [word for word in QUERY if word in words], "own": round(score(words, QUERY, size, here), 6), "whole": round(score(words, QUERY, total, found), 6)}
                                     for name, words in documents.items()]})
    shipped, ruled = search_as_shipped(SHARDS, QUERY, 3), search(SHARDS, QUERY, 3)

    def practice(module):
        module.SENT.clear()
        results = module.search(module.SHARDS, module.QUERY, 4)
        return {"names": [name for name, points in results], "sent": list(module.SENT)}

    return {"query": list(QUERY), "total": total, "found": found, "shards": shards,
            "shipped": {"names": [name for name, points in shipped], "complete": complete(shipped, index, QUERY)},
            "rule": {"names": [name for name, points in ruled], "complete": complete(ruled, index, QUERY)},
            "practice": {"shipped": practice(starter), "answer": practice(practice_answer)}}
