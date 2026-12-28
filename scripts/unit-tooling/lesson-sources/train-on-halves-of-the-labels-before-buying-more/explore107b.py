import time
from explore107 import runs

def show(kw, bought, seeds):
    start = time.time()
    for seed in seeds:
        out, nxt = runs(seed, bought=bought, **kw)
        sizes = sorted(out)
        means = [sum(out[s]) / len(out[s]) / 10 for s in sizes]
        spreads = [(max(out[s]) - min(out[s])) / 10 for s in sizes]
        gains = [later - earlier for earlier, later in zip(means, means[1:])]
        line = "  ".join(f"{s}: {m:.1f} ({sp:.1f})" for s, m, sp in zip(sizes, means, spreads))
        print(f"  {seed} {line} | gains {' '.join(f'{g:+.1f}' for g in gains)} | next {nxt / 10 - means[-1]:+.1f} | first runs {out[sizes[-2]][0] / 10:.1f} -> {out[sizes[-1]][0] / 10:.1f}")
    print(f"  {kw} bought {bought}: {time.time() - start:.2f} s")

for kw in ({"signal": 0.5}, {"signal": 0.6}, {"signal": 0.5, "vocabulary": 300, "own": 40}, {"signal": 0.45, "vocabulary": 400, "own": 60, "length": 6}):
    show(kw, 3200, (10701, 10702, 10703, 10704))
for kw in ({"signal": 0.35}, {"signal": 0.3}, {"signal": 0.25, "vocabulary": 1200, "own": 120}):
    show(kw, 32000, (10701, 10702, 10703))
