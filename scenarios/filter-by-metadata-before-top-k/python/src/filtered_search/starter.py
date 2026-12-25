"""Practice: change one behavior of the worked example.

Some indexes cannot filter first: they return the best chunks of everything,
and the filter has to run afterwards. The usual workaround is to fetch more
than is needed. Write overfetch_then_filter: it takes the best k * factor
chunks of the whole index, keeps the workspace's chunks, and returns at most
k of them.

Hint: top_k can be asked for any number of chunks, so ask it for k * factor.
Pass the result to in_workspace. Fetching more can find more than k chunks
of the workspace, so cut the list back with a slice: [:k].

Expected: for acme, twice as many fetched returns a2 a4, one short; three
times as many returns a2 a4 a1. The smallest factor that matches filtering
first for every workspace here is 3.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import sys

# One query's similarity score for every chunk in the shared index. The ids
# start with the first letter of the workspace only to make the output easy to read.
CHUNKS = [
    {"id": "a1", "workspace": "acme", "score": 0.66},
    {"id": "a2", "workspace": "acme", "score": 0.84},
    {"id": "a3", "workspace": "acme", "score": 0.45},
    {"id": "a4", "workspace": "acme", "score": 0.77},
    {"id": "g1", "workspace": "globex", "score": 0.88},
    {"id": "g2", "workspace": "globex", "score": 0.30},
    {"id": "g3", "workspace": "globex", "score": 0.91},
    {"id": "g4", "workspace": "globex", "score": 0.71},
    {"id": "i1", "workspace": "initech", "score": 0.52},
    {"id": "i2", "workspace": "initech", "score": 0.80},
]
K = 3


def in_workspace(chunks, workspace):
    """The chunks that belong to one workspace, in the order they came in."""
    kept = []
    for chunk in chunks:
        if chunk["workspace"] == workspace:
            kept.append(chunk)
    return kept


def top_k(chunks, k):
    """The k chunks with the highest score, best first. Equal scores go by id."""
    if k < 1:
        raise ValueError("k must be at least 1")
    ranked = sorted(chunks, key=lambda chunk: (-chunk["score"], chunk["id"]))
    return ranked[:k]


def filter_then_rank(chunks, workspace, k):
    """Keep the workspace's chunks first, then take the best k of those."""
    return top_k(in_workspace(chunks, workspace), k)


def rank_then_filter(chunks, workspace, k):
    """What shipped: take the best k of everything, then drop the other workspaces."""
    return in_workspace(top_k(chunks, k), workspace)


def ids(chunks):
    """The ids of the chunks in order, as one string."""
    names = []
    for chunk in chunks:
        names.append(chunk["id"])
    return " ".join(names) or "(none)"


def overfetch_then_filter(chunks, workspace, k, factor):
    """Your change goes here: take the best k * factor chunks of everything,
    keep the workspace's chunks, and return at most k of them."""
    return rank_then_filter(chunks, workspace, k)


if __name__ == "__main__":
    got = ids(overfetch_then_filter(CHUNKS, "acme", K, 2))
    if got != "a2 a4":
        print(f"NOT OK: for acme with twice as many fetched, expected a2 a4; got {got}")
        print("Ask top_k for k * factor chunks, filter them, then cut the result back to k.")
        sys.exit(1)
    got = ids(overfetch_then_filter(CHUNKS, "acme", K, 3))
    if got != "a2 a4 a1":
        print(f"NOT OK: for acme with three times as many fetched, expected a2 a4 a1 and no more than {K}; got {got}")
        sys.exit(1)

    print(f"fetch {K} times a factor, filter, keep at most {K}")
    print(f"{'factor':<8}{'fetched':<9}{'acme':<11}{'globex':<11}{'initech'}")
    smallest = 0
    for factor in [1, 2, 3, 4]:
        line = f"{factor:<8}{min(K * factor, len(CHUNKS)):<9}"
        complete = True
        for workspace in ["acme", "globex", "initech"]:
            found = overfetch_then_filter(CHUNKS, workspace, K, factor)
            line += f"{ids(found):<11}"
            if found != filter_then_rank(CHUNKS, workspace, K):
                complete = False
        print(line.rstrip())
        if complete and smallest == 0:
            smallest = factor
    print(f"the smallest factor that matches filtering first for every workspace: {smallest}")

    assert smallest == 3
    print("\nOK")
