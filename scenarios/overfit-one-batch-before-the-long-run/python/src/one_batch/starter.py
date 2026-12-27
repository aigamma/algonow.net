"""Practice: change one behavior of the worked example.

The check takes all of its steps, whether the loop needs them or not.
How many does a loop that works need? Change needed so that it stops at
the first step after which the loss on the batch is under the bar, and
returns the number of that step; and so that it returns None when the
steps up to the limit are not enough. As the file is written, needed
takes every step and returns the limit.

Expected: the repaired step is under the bar after 101 steps.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import math
import sys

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


def needed(step_of, batch, limit):
    """Your change goes here. As shipped: every step up to the limit is
    taken, and the limit is returned."""
    weights = [0.0] * (len(batch[0][0]) + 1)
    for count in range(1, limit + 1):
        weights = step_of(weights, batch, RATE)
    return limit


if __name__ == "__main__":
    got = needed(step, BATCH, 300)
    if got != 101:
        print(f"NOT OK: the repaired step is under the bar after 101 steps; got {got}")
        sys.exit(1)
    got = needed(step_as_shipped, BATCH, 300)
    if got is not None:
        print(f"NOT OK: the step as shipped never gets under the bar, so None; got {got}")
        sys.exit(1)
    got = needed(step, BATCH, 101)
    if got != 101:
        print(f"NOT OK: with a limit of 101 the last step still counts: 101; got {got}")
        sys.exit(1)
    got = needed(step, BATCH, 100)
    if got is not None:
        print(f"NOT OK: with a limit of 100 the loop is one step short, so None; got {got}")
        sys.exit(1)

    print(f"one batch of {len(BATCH)} examples, a bar of {BAR:.2f}, and at most {STEPS} steps\n")
    for name, step_of in (("repaired", step), ("as shipped", step_as_shipped)):
        count = needed(step_of, BATCH, STEPS)
        if count is None:
            print(f"{name}: not under the bar after {STEPS} steps")
        else:
            print(f"{name}: under the bar after {count} steps")
    print("\nOK")
