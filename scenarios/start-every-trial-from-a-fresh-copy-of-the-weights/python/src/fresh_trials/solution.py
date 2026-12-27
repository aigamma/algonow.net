"""Start every trial from a fresh copy of the weights.

Before a long fine-tuning run, Orbit tries five learning rates for twenty
steps each and keeps the one with the lowest validation loss. The sweep
that shipped gave the pretrained weights a second name and trained under
that name. A second name is not a copy: every trial changed the same
list, so each one began where the last had stopped. The rate that was
tried last looked best, 0.03, and the long run crawled.

The rule: every trial starts from its own copy of the same starting
weights, so that the rate is the only thing that differs between trials.
And the starting weights must come out of the sweep as they went in,
which the sweep checks itself.

Run alone: python solution.py
"""
import math

STEPS = 20                              # steps of training in one trial
RATES = [3.0, 1.0, 0.3, 0.1, 0.03]      # the learning rates, in the order they are tried
PRETRAINED = [0.1, -0.2, 0.3]           # a bias and two weights, as they came

# Rows of two numbers and a label, 1 or 0: eight to train on, six to validate on.
TRAIN = [(1.9, -1.5, 0), (2.5, -1.7, 1), (1.9, -0.8, 1), (2.9, -2.2, 0),
         (-1.6, 0.7, 1), (2.6, 0.5, 1), (-0.6, -1.6, 0), (1.9, 1.6, 1)]
VALID = [(-2.8, 0.7, 0), (-1.7, 0.4, 0), (-0.6, -2.1, 0),
         (0.3, 2.7, 1), (-2.6, -1.3, 0), (0.8, 2.1, 1)]


def predict(weights, row):
    """The chance of the label 1 for a row: the bias, and each weight
    times its number, pressed between 0 and 1."""
    score = weights[0] + weights[1] * row[0] + weights[2] * row[1]
    score = max(-30.0, min(30.0, score))      # so that exp and log stay in range
    return 1 / (1 + math.exp(-score))


def loss(weights, rows):
    """The mean loss over some rows: small where the chance of the true
    label is high."""
    total = 0.0
    for row in rows:
        chance = predict(weights, row)
        if row[2] == 1:
            total += -math.log(chance)
        else:
            total += -math.log(1 - chance)
    return total / len(rows)


def train(weights, rows, rate, steps):
    """Gradient descent, in place: the list that is handed in is changed,
    and nothing is returned."""
    for step in range(steps):
        slope = [0.0, 0.0, 0.0]
        for row in rows:
            miss = predict(weights, row) - row[2]
            slope[0] += miss
            slope[1] += miss * row[0]
            slope[2] += miss * row[1]
        for place in range(3):
            weights[place] -= rate * slope[place] / len(rows)


def sweep_as_shipped(start, rates, rows, held_out, steps):
    """What shipped: a second name for the starting weights. Every trial
    trains the same list, so each begins where the last one stopped."""
    results = []
    weights = start                       # the same list, under another name
    for rate in rates:
        train(weights, rows, rate, steps)
        results.append((loss(weights, held_out), rate))
    return results


def sweep(start, rates, rows, held_out, steps):
    """The rule: every trial trains its own copy of the starting weights,
    and the starting weights come out as they went in. Returns a pair of
    the validation loss and the rate for every trial."""
    before = list(start)
    results = []
    for rate in rates:
        weights = list(start)             # a new list with the same numbers
        train(weights, rows, rate, steps)
        results.append((loss(weights, held_out), rate))
    assert list(start) == before, "a trial changed the starting weights"
    return results


if __name__ == "__main__":
    start = list(PRETRAINED)
    shipped = sweep_as_shipped(start, RATES, TRAIN, VALID, STEPS)
    ruled = sweep(PRETRAINED, RATES, TRAIN, VALID, STEPS)
    fresh = {}
    for value, rate in ruled:
        fresh[rate] = value

    print("rate    as shipped   from a fresh copy")
    for place, rate in enumerate(RATES):
        print(f"{rate:<7} {shipped[place][0]:.3f}        {ruled[place][0]:.3f}")
    print()
    worst, best = min(shipped)[1], min(ruled)[1]
    print(f"as shipped: the lowest loss is at {worst}, the rate that was tried last")
    print(f"  the starting weights went in as {PRETRAINED} and came out as "
          f"[{start[0]:.2f}, {start[1]:.2f}, {start[2]:.2f}]")
    print(f"with the rule: the lowest loss is at {best}")
    print(f"  from a fresh copy, {worst} reaches {fresh[worst]:.3f} and {best} reaches "
          f"{fresh[best]:.3f}")
    back = list(reversed(RATES))
    turned = min(sweep_as_shipped(list(PRETRAINED), back, TRAIN, VALID, STEPS))[1]
    same = min(sweep(PRETRAINED, back, TRAIN, VALID, STEPS))[1]
    print(f"tried in the other order: as shipped picks {turned}, and the rule picks {same}")

    assert start is not PRETRAINED and start != PRETRAINED, "the sweep trained what it was given"
    assert PRETRAINED == [0.1, -0.2, 0.3], "the rule left the pretrained weights alone"
    assert (worst, best) == (0.03, 0.3), "the two picks"
    assert shipped[0] == ruled[0], "the first trial is the same in both: it began at the start"
    assert shipped[1] != ruled[1], "the second trial as shipped began where the first stopped"
    assert (turned, same) == (3.0, 0.3), "only the rule gives the same pick in any order"
    assert fresh[worst] > fresh[best] + 0.2, "the rate that shipped is far worse from the start"
    print("OK")
