import random, statistics, time, math
import explore120 as e

def study(seed, count, cells_n, queries_n, k, spread, clumps_n, D=8):
    e.D = D
    rng = random.Random(seed)
    centers_true = e.clumps(rng, clumps_n)
    vectors = e.draw(rng, centers_true, count, spread)
    t0 = time.time()
    centers = e.train(rng, vectors, cells_n)
    cells = e.build(vectors, centers)
    queries = e.draw(rng, centers_true, queries_n, spread)
    gold = [e.exact(query, vectors, k) for query in queries]
    line = f"spread {spread} clumps {clumps_n} cells {cells_n} n {count}: "
    chosen = None
    for probes in (1, 2, 3, 4, 6, 8, 12, 16):
        recalls, reads = [], []
        for query, want in zip(queries, gold):
            got, read = e.approximate(query, vectors, centers, cells, probes, k)
            recalls.append(len(set(got) & set(want)) / k); reads.append(read)
        if chosen is None and statistics.mean(recalls) >= 0.95: chosen = probes
        line += f"p{probes} {statistics.mean(recalls):.3f} ({100 * statistics.mean(reads) / count:.0f}%) "
    print(line + f"| 0.95 at {chosen} | {time.time() - t0:.1f} s")

for spread, clumps_n, cells_n in ((0.22, 24, 32), (0.4, 24, 32), (0.6, 24, 32), (0.6, 12, 32), (0.6, 12, 48), (1.0, 6, 32), (0.8, 8, 40)):
    study(12001, 1500, cells_n, 200, 10, spread, clumps_n)
