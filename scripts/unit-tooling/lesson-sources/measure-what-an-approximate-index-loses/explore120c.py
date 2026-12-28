"""Search for a small picture: 16 chunks in the plane, 4 cells, 5 queries, the 3 nearest of each."""
import math, random

K = 3

def nearest(point, centers):
    best = 0
    for place, center in enumerate(centers):
        if math.dist(point, center) < math.dist(point, centers[best]):
            best = place
    return best

def cells_of(chunks, centers):
    cells = [[] for _ in centers]
    for name, vector in chunks:
        cells[nearest(vector, centers)].append((name, vector))
    return cells

def exact(query, chunks, k):
    return [name for far, name in sorted((math.dist(query, vector), name) for name, vector in chunks)[:k]]

def approximate(query, centers, cells, probes, k):
    order = sorted((math.dist(query, center), place) for place, center in enumerate(centers))
    candidates = []
    for far, place in order[:probes]:
        candidates = candidates + cells[place]
    return exact(query, candidates, k), len(candidates)

def recall(queries, chunks, centers, cells, probes, k):
    found = wanted = measured = 0
    for name, query in queries:
        truth = exact(query, chunks, k)
        got, count = approximate(query, centers, cells, probes, k)
        found += len(set(got) & set(truth)); wanted += len(truth); measured += count
    return found / wanted, measured / len(queries)

def gaps_ok(query, chunks):
    far = sorted(math.dist(query, vector) for name, vector in chunks)
    return all(b - a > 0.12 for a, b in zip(far[:5], far[1:6]))

found = 0
for seed in range(1, 4000):
    rng = random.Random(12000 + seed)
    clumps = [(1.5 + 7 * rng.random(), 1.5 + 7 * rng.random()) for _ in range(4)]
    if min(math.dist(a, b) for i, a in enumerate(clumps) for b in clumps[i + 1:]) < 3.0: continue
    points = []
    sizes = [5, 5, 4, 2]
    for clump, size in zip(clumps, sizes):
        for _ in range(size):
            points.append((round(min(9.6, max(0.4, clump[0] + 2.6 * (rng.random() - 0.5) * 1.6)), 1), round(min(9.6, max(0.4, clump[1] + 2.6 * (rng.random() - 0.5) * 1.6)), 1)))
    if len(set(points)) < 16: continue
    if min(math.dist(a, b) for i, a in enumerate(points) for b in points[i + 1:]) < 0.7: continue
    chunks = [(f"c{n + 1}", p) for n, p in enumerate(points)]
    centers = []
    start = 0
    for size in sizes:
        group = points[start:start + size]; start += size
        centers.append((round(sum(p[0] for p in group) / size, 1), round(sum(p[1] for p in group) / size, 1)))
    cells = cells_of(chunks, centers)
    if sorted(len(c) for c in cells) != [2, 4, 5, 5]: continue
    queries = []
    tries = 0
    while len(queries) < 5 and tries < 200:
        tries += 1
        q = (round(0.8 + 8.4 * rng.random(), 1), round(0.8 + 8.4 * rng.random(), 1))
        if min(math.dist(q, p) for p in points) < 0.5 or not gaps_ok(q, chunks): continue
        two = sorted(math.dist(q, c) for c in centers)[:2]
        if two[1] - two[0] < 0.15: continue
        if any(math.dist(q, other) < 1.2 for _, other in queries): continue
        queries.append((f"q{len(queries) + 1}", q))
    if len(queries) < 5: continue
    r = [recall(queries, chunks, centers, cells, probes, K) for probes in (1, 2, 3, 4)]
    if not (0.5 <= r[0][0] <= 0.67 and 0.9 <= r[1][0] < 1.0 and r[2][0] == 1.0): continue
    # the first query: its nearest cell holds at least 3 chunks, and with one probe it misses exactly one neighbor
    first = queries[0][1]
    got1, n1 = approximate(first, centers, cells, 1, K)
    truth = exact(first, chunks, K)
    if n1 < 3 or len(set(got1) & set(truth)) != 2: continue
    if approximate(first, centers, cells, 2, K)[0] != truth: continue
    small = [q for name, q in queries if approximate(q, centers, cells, 1, K)[1] < 3]
    if len(small) != 1: continue
    found += 1
    print("seed", seed, "centers", centers, "sizes", [len(c) for c in cells])
    print("  chunks", chunks)
    print("  queries", queries)
    print("  recall", [(round(a, 3), round(b, 2)) for a, b in r])
    for name, q in queries:
        print("   ", name, exact(q, chunks, K), approximate(q, centers, cells, 1, K), approximate(q, centers, cells, 2, K))
    if found >= 4: break
print("found", found)
