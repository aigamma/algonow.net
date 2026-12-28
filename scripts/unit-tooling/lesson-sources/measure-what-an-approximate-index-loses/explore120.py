"""Explore: an index that searches only the nearest cells, against exact search."""
import math, random, statistics, time

D = 8

def clumps(rng, count):
    return [[2 * rng.random() - 1 for _ in range(D)] for _ in range(count)]

def draw(rng, centers, count, spread=0.22):
    out = []
    for _ in range(count):
        center = centers[int(rng.random() * len(centers))]
        out.append([value + spread * (rng.random() + rng.random() + rng.random() + rng.random() - 2) for value in center])
    return out

def nearest(point, centers):
    best, where = None, -1
    for place, center in enumerate(centers):
        far = math.dist(point, center)
        if best is None or far < best:
            best, where = far, place
    return where

def train(rng, vectors, cells, rounds=5):
    centers = [list(vectors[int(rng.random() * len(vectors))]) for _ in range(cells)]
    for _ in range(rounds):
        groups = [[] for _ in centers]
        for vector in vectors:
            groups[nearest(vector, centers)].append(vector)
        for place, group in enumerate(groups):
            if group:
                centers[place] = [sum(column) / len(group) for column in zip(*group)]
    return centers

def build(vectors, centers):
    cells = [[] for _ in centers]
    for number, vector in enumerate(vectors):
        cells[nearest(vector, centers)].append(number)
    return cells

def exact(query, vectors, k):
    return [number for far, number in sorted((math.dist(query, vector), number) for number, vector in enumerate(vectors))[:k]]

def approximate(query, vectors, centers, cells, probes, k):
    order = sorted(range(len(centers)), key=lambda place: math.dist(query, centers[place]))[:probes]
    found = []
    read = 0
    for place in order:
        for number in cells[place]:
            found.append((math.dist(query, vectors[number]), number))
            read += 1
    return [number for far, number in sorted(found)[:k]], read

def study(seed=12001, count=1500, cells_n=32, queries_n=200, k=10):
    rng = random.Random(seed)
    centers_true = clumps(rng, 24)
    vectors = draw(rng, centers_true, count)
    t0 = time.time()
    centers = train(rng, vectors, cells_n)
    cells = build(vectors, centers)
    queries = draw(rng, centers_true, queries_n)
    gold = [exact(query, vectors, k) for query in queries]
    print("built in", round(time.time() - t0, 2), "s | cell sizes: smallest", min(len(c) for c in cells), "largest", max(len(c) for c in cells), "empty", sum(1 for c in cells if not c))
    chosen = None
    for probes in (1, 2, 3, 4, 6, 8, 16, 32):
        recalls, reads, perfect = [], [], 0
        for query, want in zip(queries, gold):
            got, read = approximate(query, vectors, centers, cells, probes, k)
            hit = len(set(got) & set(want)) / k
            recalls.append(hit); reads.append(read); perfect += hit == 1.0
        if chosen is None and statistics.mean(recalls) >= 0.95: chosen = probes
        print(f"probes {probes:>2}: recall {statistics.mean(recalls):.4f}, all ten found for {perfect} of {queries_n} queries, first neighbor found {sum(1 for q, w in zip(queries, gold) if approximate(q, vectors, centers, cells, probes, k)[0][:1] == w[:1])}, vectors read {statistics.mean(reads):.0f} ({100 * statistics.mean(reads) / count:.1f}%)")
    print("smallest probes for 0.95:", chosen)
    # near a border: the ratio of the distances to the two nearest centers
    ratios = []
    for query, want in zip(queries, gold):
        two = sorted(math.dist(query, c) for c in centers)[:2]
        got, read = approximate(query, vectors, centers, cells, 1, k)
        ratios.append((two[0] / two[1], len(set(got) & set(want)) / k))
    ratios.sort()
    quarter = len(ratios) // 4
    print("probes 1: recall for the quarter of queries furthest from a border", round(statistics.mean(r for _, r in ratios[:quarter]), 3), "| nearest to a border", round(statistics.mean(r for _, r in ratios[-quarter:]), 3))
    # new data without new centers
    more = draw(rng, clumps(rng, 8), 750)
    vectors2 = vectors + more
    cells2 = build(vectors2, centers)
    queries2 = draw(rng, centers_true, queries_n // 2) + [list(v) for v in more[:queries_n // 2]]
    queries2 = [[value + 0.05 * (rng.random() - 0.5) for value in q] for q in queries2]
    gold2 = [exact(q, vectors2, k) for q in queries2]
    for probes in (chosen, 2 * chosen):
        rec, reads = [], []
        for q, w in zip(queries2, gold2):
            got, read = approximate(q, vectors2, centers, cells2, probes, k)
            rec.append(len(set(got) & set(w)) / k); reads.append(read)
        old, new = statistics.mean(rec[:queries_n // 2]), statistics.mean(rec[queries_n // 2:])
        print(f"after 750 new vectors with the old centers, probes {probes}: recall {statistics.mean(rec):.4f} (old kind {old:.4f}, new kind {new:.4f}), vectors read {statistics.mean(reads):.0f} ({100 * statistics.mean(reads) / len(vectors2):.1f}%), largest cell {max(len(c) for c in cells2)}")
    print("seconds", round(time.time() - t0, 2))

study()
