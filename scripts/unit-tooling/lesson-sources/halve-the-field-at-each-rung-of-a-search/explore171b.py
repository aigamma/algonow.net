import math, random, statistics
from explore171 import bowl, true_loss, table, halving, GRID
from measure171 import draw_rates, first_epoch, few_full, median_rule

def run(seed, grid, searches=1000, epochs=8, sigma=0.008):
    rng = random.Random(seed)
    gaps = {"halving": [], "from 2": [], "three full": [], "coarse three": [], "full": [], "first epoch": []}
    same = {k: 0 for k in gaps}
    stopped_winner_at = {1: 0, 2: 0, 4: 0}
    for _ in range(searches):
        problem = bowl(rng)
        rates = list(GRID) if grid else draw_rates(rng, 8)
        exact = table(rates, problem, epochs, None, 0.0)
        noisy = table(rates, problem, epochs, rng, sigma)
        truth = min(exact, key=lambda n: (exact[n][epochs - 1], n))
        full = min(noisy, key=lambda n: (noisy[n][epochs - 1], n))
        w1, s1, rungs = halving(noisy, 1, epochs)
        picks = {"halving": w1, "from 2": halving(noisy, 2, epochs)[0], "three full": few_full(noisy, 3, epochs)[0],
                 "coarse three": min((2, 5, 8), key=lambda n: (noisy[n][epochs - 1], n)), "full": full,
                 "first epoch": first_epoch(noisy, epochs)[0]}
        for k, pick in picks.items():
            gaps[k].append(exact[pick][epochs - 1] - exact[truth][epochs - 1])
            same[k] += pick == full
        if w1 != full:
            for epoch, field in rungs:
                if full in field[len(field) // 2:] and epoch < epochs:
                    stopped_winner_at[epoch] += 1
                    break
    print("grid" if grid else "random rates", seed)
    for k, g in gaps.items():
        g2 = sorted(g)
        print(f"  {k:<13} same {same[k]:>4} mean {statistics.fmean(g):.4f} median {g2[len(g2)//2]:.4f} p90 {g2[int(0.9*len(g2))]:.4f}"
              f" within 0.005: {sum(x <= 0.005 for x in g)} within 0.01: {sum(x <= 0.01 for x in g)} within 0.02: {sum(x <= 0.02 for x in g)}")
    print("  the full search's pick was stopped at epoch", stopped_winner_at)

run(17101, True)
run(17102, True)
run(17101, False)
