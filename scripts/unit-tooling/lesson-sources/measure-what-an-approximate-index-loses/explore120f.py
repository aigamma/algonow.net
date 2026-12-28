"""For one layout: what a query at each place of the plane would show."""
import math, sys
sys.argv = ['x']
K = 3
chunks = [('c1', (4.1, 3.1)), ('c2', (3.3, 0.4)), ('c3', (2.4, 3.7)), ('c4', (2.9, 1.3)), ('c5', (1.9, 1.7)), ('c6', (5.6, 7.2)), ('c7', (6.6, 4.5)), ('c8', (8.1, 5.5)), ('c9', (8.8, 5.9)), ('c10', (7.8, 6.8)), ('c11', (0.4, 9.6)), ('c12', (0.4, 7.7)), ('c13', (2.4, 7.2)), ('c14', (1.9, 7.9)), ('c15', (9.1, 1.7)), ('c16', (8.4, 3.1))]
centers = [(2.9, 2.0), (7.4, 6.0), (1.3, 8.1), (8.8, 2.4)]

def nearest(point, centers):
    best = 0
    for place, center in enumerate(centers):
        if math.dist(point, center) < math.dist(point, centers[best]): best = place
    return best
cells = [[] for _ in centers]
for name, vector in chunks: cells[nearest(vector, centers)].append((name, vector))
def exact(query, chunks, k): return [name for far, name in sorted((math.dist(query, vector), name) for name, vector in chunks)[:k]]
def approximate(query, probes):
    order = sorted((math.dist(query, center), place) for place, center in enumerate(centers))
    cand = []
    for far, place in order[:probes]: cand = cand + cells[place]
    return exact(query, cand, K), len(cand)
print("cells", [[n for n, v in c] for c in cells])
codes = {}
for iy in range(96, 3, -4):
    row = ""
    for ix in range(4, 97, 2):
        q = (ix / 10, iy / 10)
        truth = exact(q, chunks, K)
        h = [len(set(approximate(q, p)[0]) & set(truth)) for p in (1, 2, 3)]
        n1 = approximate(q, 1)[1]
        far = sorted(math.dist(q, v) for n, v in chunks)
        tight = min(b - a for a, b in zip(far[:5], far[1:6])) < 0.1 or min(math.dist(q, v) for n, v in chunks) < 0.5
        two = sorted(math.dist(q, c) for c in centers)
        if two[1] - two[0] < 0.15 or two[2] - two[1] < 0.15: tight = True
        mark = "." if tight else ("s" if n1 == 2 else ("W" if h == [3, 3, 3] else ("A" if h == [2, 3, 3] else ("B" if h == [1, 3, 3] else ("C" if h[1] == 2 and h[2] == 3 else ("D" if h == [0, 3, 3] else "?"))))))
        for name, v in chunks:
            if abs(v[0] - q[0]) < 0.1 and abs(v[1] - q[1]) < 0.2: mark = "o"
        row += mark
    print(f"{iy / 10:4.1f} {row}")
print("     " + "".join(str((ix // 10) % 10) if ix % 10 == 0 else " " for ix in range(4, 97, 2)))
for q in [(4.6, 5.2), (3.4, 5.6), (5.4, 2.4), (6.4, 1.6), (2.2, 5.4), (4.8, 6.0), (6.0, 3.0), (7.4, 3.8), (3.6, 2.2), (7.6, 1.2), (1.4, 5.2), (5.0, 4.4)]:
    truth = exact(q, chunks, K)
    print(q, truth, [approximate(q, p) for p in (1, 2, 3)])
