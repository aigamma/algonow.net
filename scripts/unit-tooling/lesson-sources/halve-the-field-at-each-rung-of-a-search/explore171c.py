import math, random
from explore171 import bowl, table, halving, GRID
problem = bowl()
rng = random.Random(17101)
noisy = table(GRID, problem, 8, rng, 0.008)
rounded = {n: [round(v, 3) for v in row] for n, row in noisy.items()}
for n, row in rounded.items():
    print(n, f"{GRID[n-1]:.0e}", " ".join(f"{v:.3f}" for v in row))
w, spent, rungs = halving(rounded)
print("halving", w, spent, rungs)
for epoch in (1, 2, 4, 8):
    print(epoch, sorted((rounded[n][epoch - 1], n) for n in rounded))
flat = [v for row in rounded.values() for v in row]
print("repeated values:", sorted(v for v in set(flat) if flat.count(v) > 1))
print("rises:", [(n, e + 1) for n, row in rounded.items() for e in range(1, 8) if row[e] > row[e - 1]])
