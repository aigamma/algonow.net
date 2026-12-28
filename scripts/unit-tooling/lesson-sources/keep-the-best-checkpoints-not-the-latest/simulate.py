"""Simulated fine-tuning runs whose evaluation loss falls, turns, and rises, to measure which checkpoints are left."""
import math, random


def simulated_runs(seed=5101, runs=1000, evaluations=20):
    """For every run a list of checkpoints with the loss that the evaluation
    measured and the loss the model really has on fresh data. The real loss
    falls, turns at a point that differs from run to run, and rises as the
    model overfits; the measured one is the real one with noise."""
    rng = random.Random(seed)
    out = []
    for _ in range(runs):
        turn = rng.uniform(5, 16)               # the evaluation at which the real loss is lowest
        depth = rng.uniform(0.5, 1.2)
        rise = rng.uniform(0.01, 0.05)
        checkpoints = []
        for number in range(1, evaluations + 1):
            real = 1.0 + depth * math.exp(-number / (turn / 3)) + rise * max(0.0, number - turn)
            seen = round(real + rng.gauss(0, 0.02), 4)
            checkpoints.append({"step": number * 500, "loss": seen, "real": round(real, 4)})
        out.append(checkpoints)
    return out


def final(checkpoints, keep, rule):
    on_disk = []
    for checkpoint in checkpoints:
        on_disk.append(checkpoint)
        steps = rule(on_disk, keep)
        on_disk = [c for c in on_disk if c["step"] in steps]
    return on_disk


if __name__ == "__main__":
    import sys
    sys.path.insert(0, '.')
    from solution import kept, kept_shipped
    runs = simulated_runs()
    for name, rule, keep in (('latest 3 (shipped)', kept_shipped, 3), ('best 3 + latest', kept, 3), ('best 1 + latest', kept, 1), ('best 5 + latest', kept, 5)):
        has_best_seen = has_best_real = 0
        gap_seen = gap_real = 0.0
        sizes = 0
        for checkpoints in runs:
            left = final(checkpoints, keep, rule)
            best_seen = min(checkpoints, key=lambda c: (c["loss"], c["step"]))
            best_real = min(checkpoints, key=lambda c: (c["real"], c["step"]))
            steps = {c["step"] for c in left}
            has_best_seen += best_seen["step"] in steps
            has_best_real += best_real["step"] in steps
            gap_seen += min(c["loss"] for c in left) - best_seen["loss"]
            gap_real += min(c["real"] for c in left) - best_real["real"]
            sizes += len(left)
        n = len(runs)
        print(f"{name:<20} lowest measured loss still on disk: {has_best_seen:>4} of {n} | lowest real loss on disk: {has_best_real:>4} | mean gap measured {gap_seen / n:.4f} real {gap_real / n:.4f} | checkpoints on disk {sizes / n:.2f}")
    turns = [min(range(20), key=lambda i: r[i]["real"]) + 1 for r in runs]
    print('the real loss is lowest at evaluation: min', min(turns), 'max', max(turns), 'mean', sum(turns) / len(turns), '| lowest in the last three evaluations:', sum(t >= 18 for t in turns))
    last = [r[-1]["real"] - min(c["real"] for c in r) for r in runs]
    print('real loss of the last checkpoint above the best one: mean', f"{sum(last) / len(last):.4f}", 'max', f"{max(last):.4f}")
