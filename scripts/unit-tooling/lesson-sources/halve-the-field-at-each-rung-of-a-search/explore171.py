"""Explore a made-up world of learning curves: gradient descent on a bowl, with noise."""
import math, random, statistics, sys

def bowl(rng=None):
    if rng is None:
        hs = [5.0, 16.5, 54.8, 181.0, 600.0]
        return {"curvatures": hs, "part": 0.16, "floor": 0.30, "noise": 75.0, "steps": 100}
    hs = []
    for _ in range(5):
        hs.append(math.exp(rng.uniform(math.log(4.0), math.log(700.0))))
    hs.sort()
    return {"curvatures": hs, "part": 0.16, "floor": rng.uniform(0.25, 0.35),
            "noise": rng.uniform(50.0, 100.0), "steps": 100}

def true_loss(rate, problem, epoch):
    loss = problem["floor"] + problem["noise"] * rate
    for h in problem["curvatures"]:
        base = abs(1.0 - rate * h)
        try:
            loss += problem["part"] * base ** (2 * problem["steps"] * epoch)
        except OverflowError:
            return math.inf
    return loss

GRID = [1e-05, 2e-05, 5e-05, 1e-04, 2e-04, 5e-04, 1e-03, 2e-03]

def table(rates, problem, epochs, rng, sigma):
    rows = {}
    for number, rate in enumerate(rates, start=1):
        row = []
        for epoch in range(1, epochs + 1):
            value = true_loss(rate, problem, epoch)
            if rng is not None:
                value += rng.gauss(0.0, sigma)
            row.append(value)
        rows[number] = row
    return rows

def halving(losses, first=1, last=8):
    field = sorted(losses)
    spent, done, epochs = 0, 0, first
    rungs = []
    while True:
        spent += len(field) * (epochs - done)
        done = epochs
        scored = sorted((losses[name][epochs - 1], name) for name in field)
        field = [name for _, name in scored]
        rungs.append((epochs, list(field)))
        if epochs >= last:
            break
        if len(field) > 1:
            field = field[:len(field) // 2]
        epochs = min(2 * epochs, last)
    return field[0], spent, rungs

if __name__ == "__main__":
    problem = bowl()
    exact = table(GRID, problem, 8, None, 0.0)
    print("exact")
    for number, row in exact.items():
        print(number, f"{GRID[number-1]:.0e}", " ".join(f"{v:.3f}" for v in row))
    for seed in (17101, 17102, 17103, 17104, 17105):
        rng = random.Random(seed)
        noisy = table(GRID, problem, 8, rng, 0.008)
        winner, spent, rungs = halving(noisy)
        final = sorted((noisy[n][7], n) for n in noisy)
        print(seed, "winner", winner, "spent", spent, "rungs", [(e, f) for e, f in rungs], "final order", [n for _, n in final])
