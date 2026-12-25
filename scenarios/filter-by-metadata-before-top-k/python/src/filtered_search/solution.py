"""Worked example: filter retrieved chunks by workspace before taking the top k.

Orbit keeps the documents of every customer workspace in one shared index. A
search may only return chunks from the workspace that asked. What shipped took
the best 3 chunks of the whole index first and dropped the other workspaces
afterwards, so a workspace whose chunks ranked fourth and eighth got nothing,
and the assistant said it had found no documents. This file runs the same two
steps in both orders on the same ten chunks.

Input: one query's score for each of ten chunks, with their workspaces, inline.
Output: the ranking, then both orders of the two steps for three workspaces.
Run alone: python solution.py
"""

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


if __name__ == "__main__":
    print(f"{len(CHUNKS)} chunks in one shared index, ranked for one query; a search wants the best {K}")
    print(f"\n{'rank':>4}  {'id':<4}{'workspace':<11}{'score'}")
    for rank, chunk in enumerate(top_k(CHUNKS, len(CHUNKS)), start=1):
        print(f"{rank:>4}  {chunk['id']:<4}{chunk['workspace']:<11}{chunk['score']:.2f}")

    print(f"\n{'workspace':<11}{'in index':<10}{'filter, then rank':<19}{'rank, then filter (shipped)'}")
    for workspace in ["acme", "globex", "initech"]:
        available = len(in_workspace(CHUNKS, workspace))
        first = filter_then_rank(CHUNKS, workspace, K)
        shipped = rank_then_filter(CHUNKS, workspace, K)
        print(f"{workspace:<11}{available:<10}{ids(first):<19}{ids(shipped)}")
        assert len(first) == min(K, available), "filtering first returns every chunk it can"
        assert len(shipped) < len(first), "what shipped comes back short"

    try:
        top_k(CHUNKS, 0)
    except ValueError as error:
        print(f"\nrejected: {error}")

    assert ids(filter_then_rank(CHUNKS, "initech", K)) == "i2 i1"
    assert rank_then_filter(CHUNKS, "initech", K) == [], "the workspace whose best chunk ranks fourth gets nothing"
    print("\nOK")
