"""Search for a small picture, choosing the queries by what they show."""
import math, random
from explore120c import K, nearest, cells_of, exact, approximate, recall, gaps_ok

def kind(q, chunks, centers, cells):
    truth = exact(q, chunks, K)
    got1, n1 = approximate(q, centers, cells, 1, K)
    got2, n2 = approximate(q, centers, cells, 2, K)
    got3, n3 = approximate(q, centers, cells, 3, K)
    return (n1, len(set(got1) & set(truth)), len(set(got2) & set(truth)), len(set(got3) & set(truth)))

found = 0
for seed in range(1, 3000):
    rng = random.Random(12000 + seed)
    clumps = [(1.5 + 7 * rng.random(), 1.5 + 7 * rng.random()) for _ in range(4)]
    if min(math.dist(a, b) for i, a in enumerate(clumps) for b in clumps[i + 1:]) < 3.2: continue
    points = []
    sizes = [5, 5, 4, 2]
    for clump, size in zip(clumps, sizes):
        for _ in range(size):
            points.append((round(min(9.6, max(0.4, clump[0] + 4.0 * (rng.random() - 0.5))), 1), round(min(9.6, max(0.4, clump[1] + 4.0 * (rng.random() - 0.5))), 1)))
    if len(set(points)) < 16 or min(math.dist(a, b) for i, a in enumerate(points) for b in points[i + 1:]) < 0.8: continue
    chunks = [(f"c{n + 1}", p) for n, p in enumerate(points)]
    centers, start = [], 0
    for size in sizes:
        group = points[start:start + size]; start += size
        centers.append((round(sum(p[0] for p in group) / size, 1), round(sum(p[1] for p in group) / size, 1)))
    cells = cells_of(chunks, centers)
    if [len(c) for c in cells] != sizes: continue
    grid = []
    for ix in range(4, 97, 3):
        for iy in range(4, 97, 3):
            q = (ix / 10, iy / 10)
            if min(math.dist(q, p) for p in points) < 0.6 or min(math.dist(q, c) for c in centers) < 0.5 or not gaps_ok(q, chunks): continue
            two = sorted(math.dist(q, c) for c in centers)[:3]
            if two[1] - two[0] < 0.2 or two[2] - two[1] < 0.2: continue
            grid.append((q, kind(q, chunks, centers, cells)))
    want = [lambda k: k[0] >= 4 and k[1:] == (2, 3, 3), lambda k: k[0] >= 4 and k[1:] == (3, 3, 3), lambda k: k[0] >= 4 and k[1:] == (1, 3, 3), lambda k: k[0] == 2 and k[1:] == (1, 3, 3), lambda k: k[0] >= 4 and k[1:] == (2, 2, 3)]
    chosen = []
    for test in want:
        pick = None
        for q, k in grid:
            if test(k) and all(math.dist(q, other) > 2.0 for other in chosen):
                pick = q; break
        if pick is None: break
        chosen.append(pick)
    if len(chosen) < 5: continue
    queries = [(f"q{n + 1}", q) for n, q in enumerate(chosen)]
    r = [recall(queries, chunks, centers, cells, probes, K) for probes in (1, 2, 3, 4)]
    found += 1
    print("seed", seed, "centers", centers)
    print("  chunks", chunks)
    print("  queries", queries)
    print("  recall", [(round(a, 3), round(b, 2)) for a, b in r])
    for name, q in queries:
        print("   ", name, exact(q, chunks, K), approximate(q, centers, cells, 1, K), approximate(q, centers, cells, 2, K)[0])
    # a small plot
    rows = [[" "] * 50 for _ in range(25)]
    for name, (x, y) in chunks: rows[24 - int(y * 2.4)][int(x * 4.9)] = "o"
    for x, y in centers: rows[24 - int(y * 2.4)][int(x * 4.9)] = "+"
    for name, (x, y) in queries: rows[24 - int(y * 2.4)][int(x * 4.9)] = name[1]
    print("\n".join("    |" + "".join(row) + "|" for row in rows))
    if found >= 3: break
print("found", found)
