"""Practice: change one behavior of the worked example.

A cell can hold fewer chunks than a search asks for. The cell of query q4
holds two, so with one probe the search gives two names where three were
asked for, and a caller that takes the third one fails. Change approximate
so that it goes on to the next nearest cell while it has measured fewer
than k chunks, and no further. As the file is written, it measures as
many cells as there are probes, however few chunks they hold.

Expected: q4 with 1 probe: c7, c16, c8
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import math
import sys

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
    """Your change goes here. As shipped: only the cells of the nearest
    centers are measured, as many cells as there are probes. The names of
    the k nearest chunks among them, and how many chunks were measured."""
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


if __name__ == "__main__":
    cells = cells_of(CHUNKS, CENTERS)
    asked = QUERIES[3][1]
    got, count = approximate(asked, CENTERS, cells, 1, K)
    if len(got) != K:
        print(f"NOT OK: a search for {K} chunks gives {K} names when the index holds as many; "
              f"got {got}")
        sys.exit(1)
    got, count = approximate(QUERIES[1][1], CENTERS, cells, 1, K)
    if count != 5:
        print(f"NOT OK: q2 finds {K} chunks in its own cell, so 5 chunks are measured; got {count}")
        sys.exit(1)
    got, count = approximate(asked, CENTERS, cells, 1, K)
    if count != 7:
        print(f"NOT OK: q4 needs one more cell and no further, so 7 chunks are measured; "
              f"got {count}")
        sys.exit(1)
    try:
        got, count = approximate((0.0, 0.0), [(0.0, 0.0), (5.0, 5.0)],
                                 [[("a", (0.0, 1.0))], [("b", (5.0, 4.0))]], 1, K)
    except IndexError:
        got, count = None, None
    if got != ["a", "b"]:
        print(f"NOT OK: an index with two chunks gives both, and no error; got {got}")
        sys.exit(1)

    got, count = approximate(asked, CENTERS, cells, 1, K)
    print(f"q4 with 1 probe: {', '.join(got)}")
    share, measured = recall(QUERIES, CHUNKS, CENTERS, cells, 1, K)
    print(f"with 1 probe, and further cells while under {K} chunks: recall {share:.2f}, "
          f"and {measured:.1f} chunks measured")
    print("OK")
