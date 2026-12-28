"""Measure successive halving against its rivals in a seeded world of learning curves."""
import math, random, statistics, sys, time
from explore171 import bowl, true_loss, table, halving

LOW, HIGH = 1e-05, 2e-03

def draw_rates(rng, count):
    rates = []
    for _ in range(count):
        rates.append(math.exp(rng.uniform(math.log(LOW), math.log(HIGH))))
    return rates

def first_epoch(losses, last):
    best = min(losses, key=lambda name: (losses[name][0], name))
    return best, len(losses) + (last - 1)

def few_full(losses, count, last):
    names = sorted(losses)[:count]
    best = min(names, key=lambda name: (losses[name][last - 1], name))
    return best, count * last

def median_rule(losses, last, startup=2, warmup=1):
    done = []          # names of trials that ran to the end
    spent = 0
    for name in sorted(losses):
        row = losses[name]
        stopped = False
        for epoch in range(1, last + 1):
            spent += 1
            if len(done) >= startup and epoch >= warmup and epoch < last:
                best = min(row[:epoch])
                middle = statistics.median(losses[other][epoch - 1] for other in done)
                if best > middle:
                    stopped = True
                    break
        if not stopped:
            done.append(name)
    best = min(done, key=lambda name: (losses[name][last - 1], name))
    return best, spent

def world(seed, searches=1000, settings=8, epochs=8, sigma=0.008):
    rng = random.Random(seed)
    names = ["full", "halving", "halving from 2", "first epoch", "two full", "three full", "median rule"]
    same, best, regret, cost = ({n: 0 for n in names} for _ in range(4))
    regret = {n: 0.0 for n in names}
    worst = {n: 0.0 for n in names}
    for _ in range(searches):
        problem = bowl(rng)
        rates = draw_rates(rng, settings)
        exact = table(rates, problem, epochs, None, 0.0)
        noisy = table(rates, problem, epochs, rng, sigma)
        truth = min(exact, key=lambda name: (exact[name][epochs - 1], name))
        full = min(noisy, key=lambda name: (noisy[name][epochs - 1], name))
        picks = {
            "full": (full, settings * epochs),
            "halving": halving(noisy, 1, epochs)[:2],
            "halving from 2": halving(noisy, 2, epochs)[:2],
            "first epoch": first_epoch(noisy, epochs),
            "two full": few_full(noisy, 2, epochs),
            "three full": few_full(noisy, 3, epochs),
            "median rule": median_rule(noisy, epochs),
        }
        for n in names:
            pick, spent = picks[n]
            same[n] += pick == full
            best[n] += pick == truth
            gap = exact[pick][epochs - 1] - exact[truth][epochs - 1]
            regret[n] += gap
            worst[n] = max(worst[n], gap)
            cost[n] += spent
    print(f"seed {seed}: {searches} searches of {settings} settings and {epochs} epochs")
    for n in names:
        print(f"  {n:<15} same as full {same[n]:>5}  the best {best[n]:>5}  mean gap {regret[n] / searches:.4f}"
              f"  worst gap {worst[n]:.3f}  mean cost {cost[n] / searches:.1f}")
    return same, best, regret, cost

if __name__ == "__main__":
    start = time.time()
    world(17101)
    world(17102)
    world(17101, settings=16, epochs=16)
    print(f"{time.time() - start:.1f} s")
