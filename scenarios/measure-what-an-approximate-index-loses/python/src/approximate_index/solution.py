"""Measure what an approximate index loses.

Orbit's help search keeps a vector for every chunk of its knowledge base
and finds the chunks whose vectors are nearest to the vector of a
question. To be fast, the index sorts the chunks into cells around a few
centers, and a search measures only the cell whose center is nearest to
the question: one probe. That shipped as it came, and the answers looked
fine. But a chunk that lies just across the border of a cell is never
measured, so some of the nearest chunks were missing from every such
answer, and nobody had counted how many.

The rule: an approximate index is measured against exact search on a
sample of real questions before it ships, and the measure is recall, the
share of the true neighbors that it finds. The number of probes is set to
the smallest one that reaches the target. And the measurement is made
again when the index or the data changes.

Run alone: python solution.py
"""
import math

K = 3            # how many chunks a search returns
TARGET = 0.90    # the recall that the index has to reach

# A chunk: its name and its vector. A real vector has hundreds of numbers;
# these have two, so that they can be drawn.
CHUNKS = [
    ("c1", (4.1, 3.1)), ("c2", (3.3, 0.4)), ("c3", (2.4, 3.7)), ("c4", (2.9, 1.3)),
    ("c5", (1.9, 1.7)), ("c6", (5.6, 7.2)), ("c7", (6.6, 4.5)), ("c8", (8.1, 5.5)),
    ("c9", (8.8, 5.9)), ("c10", (7.8, 6.8)), ("c11", (0.4, 9.6)), ("c12", (0.4, 7.7)),
    ("c13", (2.4, 7.2)), ("c14", (1.9, 7.9)), ("c15", (9.1, 1.7)), ("c16", (8.4, 3.1)),
]
# The index: four centers. A chunk belongs to the cell of its nearest center.
CENTERS = [(2.9, 2.0), (7.4, 6.0), (1.3, 8.1), (8.8, 2.4)]
# Five questions, as vectors.
QUERIES = [
    ("q1", (4.6, 5.2)), ("q2", (3.6, 2.2)), ("q3", (3.4, 5.6)), ("q4", (7.4, 3.8)),
    ("q5", (5.4, 2.4)),
]


def cells_of(chunks, centers):
    """The index: for every center, the chunks that are nearer to it than
    to any other center."""
    cells = []
    for center in centers:
        cells.append([])
    for name, vector in chunks:
        best = 0
        for place, center in enumerate(centers):
            if math.dist(vector, center) < math.dist(vector, centers[best]):
                best = place
        cells[best].append((name, vector))
    return cells


def exact(query, chunks, k):
    """Exact search: every chunk is measured. The names of the k nearest."""
    by_distance = []
    for name, vector in chunks:
        by_distance.append((math.dist(query, vector), name))
    by_distance.sort()
    names = []
    for distance, name in by_distance[:k]:
        names.append(name)
    return names


def approximate(query, centers, cells, probes, k):
    """Approximate search: only the cells of the nearest centers are
    measured, as many cells as there are probes. The names of the k nearest
    chunks among them, and how many chunks were measured."""
    order = []
    for place, center in enumerate(centers):
        order.append((math.dist(query, center), place))
    order.sort()
    candidates = []
    for distance, place in order[:probes]:
        candidates = candidates + cells[place]
    return exact(query, candidates, k), len(candidates)


def recall(queries, chunks, centers, cells, probes, k):
    """The share of the true neighbors that the approximate search finds,
    over all the queries, and how many chunks it measures for a query in
    the mean."""
    found, wanted, measured = 0, 0, 0
    for name, query in queries:
        truth = exact(query, chunks, k)
        got, count = approximate(query, centers, cells, probes, k)
        found += len(set(got) & set(truth))
        wanted += len(truth)
        measured += count
    return found / wanted, measured / len(queries)


def probes_for(queries, chunks, centers, cells, target, k):
    """The rule: the smallest number of probes whose recall reaches the
    target. With every cell searched, the search is exact."""
    for probes in range(1, len(centers)):
        if recall(queries, chunks, centers, cells, probes, k)[0] >= target:
            return probes
    return len(centers)


if __name__ == "__main__":
    cells = cells_of(CHUNKS, CENTERS)
    print(f"{len(CHUNKS)} chunks in {len(CENTERS)} cells, {len(QUERIES)} queries, "
          f"and the {K} nearest chunks of each")
    print()
    print("  query  exact search   with 1 probe   found")
    for name, query in QUERIES:
        truth = exact(query, CHUNKS, K)
        got, count = approximate(query, CENTERS, cells, 1, K)
        hits = len(set(got) & set(truth))
        print(f"  {name:<5}  {', '.join(truth):<13}  {', '.join(got):<13}  {hits} of {K}")

    print()
    shipped, shipped_measured = recall(QUERIES, CHUNKS, CENTERS, cells, 1, K)
    print(f"as shipped, with 1 probe: recall {shipped:.2f}, and {shipped_measured:.1f} chunks "
          f"measured where exact search measures {len(CHUNKS)}")
    for probes in range(2, len(CENTERS) + 1):
        share, measured = recall(QUERIES, CHUNKS, CENTERS, cells, probes, K)
        print(f"with {probes} probes: recall {share:.2f}, and {measured:.1f} chunks measured")
    chosen = probes_for(QUERIES, CHUNKS, CENTERS, cells, TARGET, K)
    print(f"the rule: the smallest number of probes that reaches {TARGET:.2f} is {chosen}")

    sizes = []
    for cell in cells:
        sizes.append(len(cell))
    assert sizes == [5, 5, 4, 2], "every chunk is in the cell of its nearest center"
    assert exact(QUERIES[0][1], CHUNKS, K) == ["c7", "c1", "c6"], "the nearest chunk comes first"
    assert shipped < TARGET, "as shipped the index misses the target"
    first = approximate(QUERIES[0][1], CENTERS, cells, 1, K)[0]
    assert first == ["c7", "c6", "c8"], "with one probe c1 is missed, across the border"
    assert chosen == 2, "two probes reach the target"
    assert recall(QUERIES, CHUNKS, CENTERS, cells, 4, K) == (1.0, 16.0), "every cell: exact"
    print("OK")
