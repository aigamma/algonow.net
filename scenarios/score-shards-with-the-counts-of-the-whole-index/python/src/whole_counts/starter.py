"""Practice: change one behavior of the worked example.

A shard does not send every document that it has: it sends its best
ones, and what the shards send is put together. As the file is written,
search shares k out among the shards, so for the best 4 each of the two
shards sends 2, and two billing pages with both words are left out for
two API pages with one. Change search so that it gives the best k of
the whole index, and no shard sends more than k results. A shard cannot
know how many of the best k are its own.

Expected: b1, b2, b3, b5
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import math
import sys

# the index: for each shard its documents, and for each document the set
# of its words
SHARDS = {
    "billing": {
        "b1": {"download", "invoice", "pdf"},
        "b2": {"download", "invoice", "year"},
        "b3": {"download", "invoice", "email"},
        "b4": {"invoice", "tax", "number"},
        "b5": {"download", "receipt", "invoice"},
    },
    "api": {
        "a1": {"download", "sdk", "python"},
        "a2": {"webhook", "invoice", "event"},
        "a3": {"rate", "limit", "token"},
        "a4": {"token", "scope", "key"},
        "a5": {"endpoint", "version", "header"},
    },
}
QUERY = ["download", "invoice"]
# how many results each shard sent, noted by from_shard
SENT = []


def counts(documents, query):
    """How many documents there are, and in how many of them each word
    of the query is."""
    found = {}
    for word in query:
        found[word] = 0
    for words in documents.values():
        for word in query:
            if word in words:
                found[word] += 1
    return len(documents), found


def score(words, query, total, found):
    """The score of one document: for each word of the query that it
    has, a weight that is larger the fewer documents have the word."""
    points = 0.0
    for word in query:
        if word in words:
            points += math.log(1 + total / found[word])
    return points


def best(scored, k):
    """The k best of a list of pairs of a score and a name: the highest
    score first, and equal scores by name."""
    order = []
    for points, name in scored:
        order.append((-points, name))
    order.sort()
    out = []
    for minus, name in order[:k]:
        out.append((name, -minus))
    return out


def whole(shards, query):
    """The counts of the whole index: those of the shards, added up."""
    total = 0
    found = {}
    for documents in shards.values():
        size, here = counts(documents, query)
        total += size
        for word in query:
            found[word] = found.get(word, 0) + here[word]
    return total, found


def from_shard(documents, query, total, found, limit):
    """What one shard sends: its best documents that have a word of the
    query, no more than the limit."""
    scored = []
    for name, words in documents.items():
        points = score(words, query, total, found)
        if points > 0:
            scored.append((points, name))
    sent = best(scored, limit)
    SENT.append(len(sent))
    return sent


def search(shards, query, k):
    """Your change goes here. As shipped: k is shared out among the
    shards, and every shard sends its share."""
    total, found = whole(shards, query)
    share = k // len(shards)
    merged = []
    for documents in shards.values():
        for name, points in from_shard(documents, query, total, found, share):
            merged.append((points, name))
    return best(merged, k)


def names(results):
    """The names of a list of results."""
    out = []
    for name, points in results:
        out.append(name)
    return out


if __name__ == "__main__":
    results = search(SHARDS, QUERY, 4)
    if names(results) != ["b1", "b2", "b3", "b5"]:
        print(f"NOT OK: the best 4 are {', '.join(names(results))}; "
              "four billing pages have both words, and they are b1, b2, b3, b5")
        sys.exit(1)
    if not SENT or max(SENT) > 4:
        print(f"NOT OK: the shards sent {SENT} results for the best 4; every shard sends "
              "its own best through from_shard, and no more than 4")
        sys.exit(1)
    other = names(search(SHARDS, ["download", "sdk"], 2))
    if other != ["a1", "b1"]:
        print(f"NOT OK: for download sdk the best 2 are {', '.join(other)}; what the shards send "
              "is put in order again, and a1 has both words")
        sys.exit(1)

    parts = []
    for name, points in results:
        parts.append(f"{name} {points:.2f}")
    print(f"the best 4 of {len(SHARDS)} shards: {', '.join(parts)}")
    print(f"every shard sent its best 4, or all that it has: {SENT[0]} and {SENT[1]} results")
    print("OK")
