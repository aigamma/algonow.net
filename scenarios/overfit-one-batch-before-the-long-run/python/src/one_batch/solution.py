"""Worked example: overfit one batch before the long run.

Orbit fine-tuned a small classifier, and the run took six hours. Its
loss stood at 0.693 at the first step and at the last: the model had
learned nothing. The step that shipped worked out a new value for each
weight and gave it to the name of a loop, which changes nothing in the
list of weights. Nobody had tried the loop on anything small.

The rule: before a long run, train on one small batch alone, for a few
hundred steps, and look at the loss on that same batch. A loop that
works learns eight examples by heart, and its loss falls under a bar. A
loop whose loss does not fall is broken, and the long run is not
started.

Input: one batch of eight examples, each two numbers and a label, and
the two steps: the one that shipped, and the one that was repaired.
All inline.
Output: the loss on the batch after some of the steps, for both, and a
verdict for each.
Run alone: python solution.py
"""
import math

# one batch: two numbers that describe a ticket, and its label, 1 or 0
BATCH = [
    ((0.9, 0.2), 1),
    ((0.8, 0.1), 1),
    ((0.7, 0.4), 1),
    ((0.6, 0.1), 1),
    ((0.2, 0.8), 0),
    ((0.1, 0.6), 0),
    ((0.3, 0.9), 0),
    ((0.4, 0.7), 0),
]
RATE = 1.0          # the learning rate
STEPS = 300         # the steps of the check, all on the same batch
BAR = 0.10          # the loss that a loop that works gets under
TINY = 1e-12        # the least chance that the loss takes the log of
SHOWN = (0, 1, 10, 25, 75, 150, 300)


def predict(weights, features):
    """The chance that the label is 1: one weight for each number, and
    the last weight on its own."""
    total = weights[-1]
    for weight, value in zip(weights, features):
        total += weight * value
    if total >= 0:
        return 1 / (1 + math.exp(-total))
    grown = math.exp(total)             # for a total far under 0, exp(-total) would overflow
    return grown / (1 + grown)


def loss_of(weights, batch):
    """The mean loss on a batch: near 0 when every chance is near its
    label, and 0.693 when every chance is one half."""
    total = 0.0
    for features, label in batch:
        chance = predict(weights, features)
        if label == 1:
            total -= math.log(max(chance, TINY))
        else:
            total -= math.log(max(1 - chance, TINY))
    return total / len(batch)


def slopes_of(weights, batch):
    """For each weight, how the loss changes when that weight grows."""
    slopes = [0.0] * len(weights)
    for features, label in batch:
        error = predict(weights, features) - label
        for place, value in enumerate(features):
            slopes[place] += error * value / len(batch)
        slopes[-1] += error / len(batch)
    return slopes


def step_as_shipped(weights, batch, rate):
    """What shipped: the new value of each weight is given to the name of
    the loop. That changes the name and not the list."""
    for weight, slope in zip(weights, slopes_of(weights, batch)):
        weight = weight - rate * slope
    return weights


def step(weights, batch, rate):
    """One step, repaired: a new list of weights, each moved against its
    slope."""
    after = []
    for weight, slope in zip(weights, slopes_of(weights, batch)):
        after.append(weight - rate * slope)
    return after


def overfit(step_of, batch, steps):
    """The rule: train on one batch alone. Returns the loss on that same
    batch before the first step and after every step."""
    weights = [0.0] * (len(batch[0][0]) + 1)
    losses = [loss_of(weights, batch)]
    for _ in range(steps):
        weights = step_of(weights, batch, RATE)
        losses.append(loss_of(weights, batch))
    return losses


if __name__ == "__main__":
    shipped = overfit(step_as_shipped, BATCH, STEPS)
    repaired = overfit(step, BATCH, STEPS)

    print(f"one batch of {len(BATCH)} examples, {STEPS} steps on that batch alone,",
          f"and a bar of {BAR:.2f} for the loss\n")
    print(f"{'after step':<12}{'as shipped':<12}repaired")
    for count in SHOWN:
        print(f"{count:<12}{shipped[count]:<12.3f}{repaired[count]:.3f}")

    print()
    for name, losses in (("as shipped", shipped), ("repaired", repaired)):
        if losses[-1] < BAR:
            print(f"{name}: the loss is {losses[-1]:.3f} after {STEPS} steps, under the bar: go")
        else:
            print(f"{name}: the loss is {losses[-1]:.3f} after {STEPS} steps, not under the bar:",
                  "stop, this loop cannot learn")

    start = [0.0, 0.0, 0.0]
    assert round(loss_of(start, BATCH), 6) == round(math.log(2), 6), "one half for every example"
    assert step_as_shipped(start, BATCH, RATE) == [0.0, 0.0, 0.0], "the list is as it was"
    assert step(start, BATCH, RATE) != start and start == [0.0, 0.0, 0.0], "a new list"
    assert shipped[-1] == shipped[0], "as shipped the loss never moves"
    assert repaired[-1] < BAR < repaired[75], "repaired: under the bar by the end"
    assert sorted(repaired, reverse=True) == repaired, "and it falls at every step"
    print("\nOK")
