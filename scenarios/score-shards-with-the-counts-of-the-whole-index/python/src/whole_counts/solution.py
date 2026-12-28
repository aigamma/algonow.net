"""Score shards with the counts of the whole index.

Orbit's help center search keeps its documents in two shards, one for
each product. A word of the query weighs more the fewer documents have
it, and every shard counted in its own documents. Nearly every billing
page says invoice, so the word weighed little there, and it weighed much
in the API shard, where one page has it. For the query download invoice
two API pages with one of the words came before every billing page that
has both.

The rule: first ask every shard in how many of its documents each word
of the query is, and add the counts up. Then score every shard with
those same counts. Only scores made with the same counts are compared.

Run alone: python solution.py
"""
import math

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


def search_as_shipped(shards, query, k):
    """What shipped: every shard scores with its own counts, and the
    scores of all shards are compared."""
    scored = []
    for documents in shards.values():
        total, found = counts(documents, query)
        for name, words in documents.items():
            scored.append((score(words, query, total, found), name))
    return best(scored, k)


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


def search(shards, query, k):
    """The rule: every shard scores with the counts of the whole index."""
    total, found = whole(shards, query)
    scored = []
    for documents in shards.values():
        for name, words in documents.items():
            scored.append((score(words, query, total, found), name))
    return best(scored, k)


def matched(words, query):
    """The words of the query that a document has."""
    out = []
    for word in query:
        if word in words:
            out.append(word)
    return out


def told(results, index, query):
    """Results in one line, each with its score and its words of the
    query. The index is a dictionary of every document."""
    parts = []
    for name, points in results:
        parts.append(f"{name} {points:.2f} ({', '.join(matched(index[name], query))})")
    return ", ".join(parts)


def complete(results, index, query):
    """How many of the results have every word of the query."""
    count = 0
    for name, points in results:
        if len(matched(index[name], query)) == len(query):
            count += 1
    return count


def counted(total, found):
    """Counts in words: the documents, and those that have each word."""
    parts = []
    for word, number in found.items():
        parts.append(f"{word} in {number}")
    return f"{total} documents: {', '.join(parts)}"


if __name__ == "__main__":
    index = {}
    for documents in SHARDS.values():
        index.update(documents)
    print(f"{len(index)} documents in {len(SHARDS)} shards, and the query: {' '.join(QUERY)}")
    print()
    print("as shipped, every shard scores with its own counts")
    for shard, documents in SHARDS.items():
        size, here = counts(documents, QUERY)
        print(f"  {shard} counts {counted(size, here)}")
    shipped = search_as_shipped(SHARDS, QUERY, 3)
    print(f"  {told(shipped, index, QUERY)}")
    print(f"  with every word of the query: {complete(shipped, index, QUERY)} of the top 3")
    print("with the rule, every shard scores with the counts of the whole index")
    total, found = whole(SHARDS, QUERY)
    print(f"  the index counts {counted(total, found)}")
    ruled = search(SHARDS, QUERY, 3)
    print(f"  {told(ruled, index, QUERY)}")
    print(f"  with every word of the query: {complete(ruled, index, QUERY)} of the top 3")

    assert counts(SHARDS["billing"], QUERY) == (5, {"download": 4, "invoice": 5}), "billing"
    assert counts(SHARDS["api"], QUERY) == (5, {"download": 1, "invoice": 1}), "the API shard"
    assert (total, found) == (10, {"download": 5, "invoice": 6}), "the counts of the whole index"
    assert told(shipped, index, ["invoice"]) == "a1 1.79 (), a2 1.79 (invoice), b1 1.50 (invoice)"
    assert complete(shipped, index, QUERY) == 1, "as shipped two pages with one word come first"
    assert complete(ruled, index, QUERY) == 3, "with the rule the pages with both words do"
    assert round(score(index["a2"], QUERY, 5, {"download": 1, "invoice": 1}), 2) == 1.79, "its own"
    assert round(score(index["a2"], QUERY, total, found), 2) == 0.98, "the counts of the whole"
    assert best([(1.0, "b"), (2.0, "c"), (1.0, "a")], 2) == [("c", 2.0), ("a", 1.0)], "by name"
    assert "invoice" in {"invoice", "tax"} and "pdf" not in {"invoice", "tax"}, "in on a set"
    assert search(SHARDS, QUERY, 3) == search({"all": index}, QUERY, 3), "one shard, or two"
    print("OK")
