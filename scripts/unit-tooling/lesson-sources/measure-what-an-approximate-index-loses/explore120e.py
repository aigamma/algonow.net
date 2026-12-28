"""Search for a small picture, choosing the queries by what they show (relaxed, with a count of what is missing)."""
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
    return all(b - a > 0.1 for a, b in zip(far[:5], far[1:6]))

def kind(q, chunks, centers, cells):
    truth = exact(q, chunks, K)
    out = [approximate(q, centers, cells, 1, K)[1]]
    for probes in (1, 2, 3):
        out.append(len(set(approximate(q, centers, cells, probes, K)[0]) & set(truth)))
    return tuple(out)

missing = {}
found = 0
layouts = 0
for seed in range(1, 6000):
    rng = random.Random(12000 + seed)
    clumps = [(1.5 + 7 * rng.random(), 1.5 + 7 * rng.random()) for _ in range(4)]
    if min(math.dist(a, b) for i, a in enumerate(clumps) for b in clumps[i + 1:]) < 3.0: continue
    points = []
    sizes = [5, 5, 4, 2]
    for clump, size in zip(clumps, sizes):
        for _ in range(size):
            points.append((round(min(9.6, max(0.4, clump[0] + 4.4 * (rng.random() - 0.5))), 1), round(min(9.6, max(0.4, clump[1] + 4.4 * (rng.random() - 0.5))), 1)))
    if len(set(points)) < 16 or min(math.dist(a, b) for i, a in enumerate(points) for b in points[i + 1:]) < 0.8: continue
    chunks = [(f"c{n + 1}", p) for n, p in enumerate(points)]
    centers, start = [], 0
    for size in sizes:
        group = points[start:start + size]; start += size
        centers.append((round(sum(p[0] for p in group) / size, 1), round(sum(p[1] for p in group) / size, 1)))
    cells = cells_of(chunks, centers)
    if [len(c) for c in cells] != sizes: continue
    layouts += 1
    grid = []
    for ix in range(4, 97, 2):
        for iy in range(4, 97, 2):
            q = (ix / 10, iy / 10)
            if min(math.dist(q, p) for p in points) < 0.6 or min(math.dist(q, c) for c in centers) < 0.5 or not gaps_ok(q, chunks): continue
            two = sorted(math.dist(q, c) for c in centers)[:3]
            if two[1] - two[0] < 0.15 or two[2] - two[1] < 0.15: continue
            grid.append((q, kind(q, chunks, centers, cells)))
    want = [("showcase", lambda k: k[0] >= 4 and k[1:] == (2, 3, 3)), ("whole", lambda k: k[0] >= 4 and k[1:] == (3, 3, 3)), ("one", lambda k: k[0] >= 4 and k[1] == 1 and k[2:] == (3, 3)),
            ("small", lambda k: k[0] == 2 and k[2:] == (3, 3)), ("three", lambda k: k[0] >= 4 and k[2] == 2 and k[3] == 3)]
    chosen = []
    for name, test in want:
        pick = None
        for q, k in grid:
            if test(k) and all(math.dist(q, other) > 1.6 for other in chosen):
                pick = q; break
        if pick is None:
            missing[name] = missing.get(name, 0) + 1
            break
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
    rows = [[" "] * 50 for _ in range(25)]
    for name, (x, y) in chunks: rows[24 - int(y * 2.4)][int(x * 4.9)] = "o"
    for x, y in centers: rows[24 - int(y * 2.4)][int(x * 4.9)] = "+"
    for name, (x, y) in queries: rows[24 - int(y * 2.4)][int(x * 4.9)] = name[1]
    print("\n".join("    |" + "".join(row) + "|" for row in rows))
    if found >= 3: break
print("layouts", layouts, "found", found, "missing kinds", missing)
