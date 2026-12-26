"""Practice: change one behavior of the worked example.

Full weights find both tickets and raise three false alarms, and the team
wants a dial between no weights and full weights. The usual one is a
power: each weight of the worked example is raised to a power between 0
and 1. A power of 1 leaves the weights as they are, a power of 0 makes
every weight 1, and a power of one half takes the square root. As this
file is written, class_weights does not look at the power. Change it so
that the weight of a class is the weight of the worked example, raised
to the power.

Hint: two stars raise a number to a power, and the brackets decide what
is raised: (a / b) ** power.

Expected: with a power of one half the weights are 0.75 and 2.24, one
chance for every ticket does best at 0.25, and step 500 is still kept.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import math
import sys

THRESHOLD = 0.5     # a ticket is flagged when its chance is at least this

# Each ticket: its id, its label (1 = it needs a person), and the chance of
# a 1 that the checkpoint of step 300 gives it, and that of step 500.
TICKETS = [
    ("t01", 0, 0.10, 0.20), ("t02", 0, 0.05, 0.10), ("t03", 0, 0.15, 0.55), ("t04", 0, 0.10, 0.20),
    ("t05", 0, 0.10, 0.20), ("t06", 0, 0.10, 0.20), ("t07", 1, 0.15, 0.60), ("t08", 0, 0.05, 0.10),
    ("t09", 0, 0.10, 0.20), ("t10", 0, 0.10, 0.20), ("t11", 0, 0.15, 0.55), ("t12", 0, 0.10, 0.20),
    ("t13", 0, 0.10, 0.20), ("t14", 0, 0.05, 0.10), ("t15", 1, 0.20, 0.55), ("t16", 0, 0.10, 0.20),
    ("t17", 0, 0.10, 0.20), ("t18", 0, 0.15, 0.55), ("t19", 0, 0.10, 0.20), ("t20", 0, 0.10, 0.20),
]


def cross_entropy(label, chance):
    """The loss of one ticket: minus the logarithm of the chance that the
    model gave to its true label."""
    if label == 1:
        return -math.log(chance)
    return -math.log(1 - chance)


def class_weights(labels, power):
    """Your change goes here. As shipped the power is not looked at, and
    every class gets its full weight."""
    counts = {}
    for label in labels:
        counts[label] = counts.get(label, 0) + 1
    weights = {}
    for label in counts:
        weights[label] = len(labels) / (len(counts) * counts[label])
    return weights


def loss_shipped(labels, chances):
    """What shipped: the plain mean of the losses."""
    total = 0.0
    for label, chance in zip(labels, chances):
        total += cross_entropy(label, chance)
    return total / len(labels)


def loss_weighted(labels, chances, weights):
    """The weighted mean: each loss times the weight of its class, over
    the sum of those weights."""
    total = 0.0
    weight_sum = 0.0
    for label, chance in zip(labels, chances):
        total += weights[label] * cross_entropy(label, chance)
        weight_sum += weights[label]
    return total / weight_sum


def best_constant(labels, weights):
    """The one chance that does best when every ticket gets it: the
    weight of the tickets with label 1, as a share of all the weight."""
    ones = 0.0
    everything = 0.0
    for label in labels:
        everything += weights[label]
        if label == 1:
            ones += weights[label]
    return ones / everything


def flags(labels, chances):
    """What a checkpoint does at the threshold: how many tickets it
    flags, how many of those need a person, and how many do not."""
    found = 0
    false_alarms = 0
    for label, chance in zip(labels, chances):
        if chance >= THRESHOLD:
            if label == 1:
                found += 1
            else:
                false_alarms += 1
    return found + false_alarms, found, false_alarms


def rounded(weights):
    """The weights as a list in the order of the labels, with four decimals, for the checks."""
    out = []
    for label in sorted(weights):
        out.append(round(weights[label], 4))
    return out


if __name__ == "__main__":
    labels = []
    chances = {"step 300": [], "step 500": []}
    for ticket, label, early, late in TICKETS:
        labels.append(label)
        chances["step 300"].append(early)
        chances["step 500"].append(late)
    got = rounded(class_weights(labels, 1))
    if got != [0.5556, 5.0]:
        print(f"NOT OK: a power of 1 gives the weights of the worked example, 0.5556 and 5.0; got {got!r}")
        sys.exit(1)
    got = rounded(class_weights(labels, 0))
    if got != [1.0, 1.0]:
        print(f"NOT OK: a power of 0 gives every class the weight 1; got {got!r}")
        sys.exit(1)
    got = rounded(class_weights(labels, 0.5))
    if got != [0.7454, 2.2361]:
        print(f"NOT OK: a power of one half gives the square roots, 0.7454 and 2.2361; got {got!r}")
        sys.exit(1)
    got = rounded(class_weights([0, 0, 0, 0, 1, 1, 2], 1))
    if got != [0.5833, 1.1667, 2.3333]:
        print(f"NOT OK: the classes are counted, and not taken to be two; for three classes got {got!r}")
        sys.exit(1)

    print(f"{len(labels)} tickets, {sum(labels)} of them need a person; the weight of a class is raised to a power")
    print(f"\n{'power':<7}{'weight of 0':<13}{'weight of 1':<13}{'one chance does best at':<25}{'step 300':<10}{'step 500':<10}keeps")
    for power in [0, 0.5, 1]:
        weights = class_weights(labels, power)
        losses = {}
        for name in chances:
            losses[name] = loss_weighted(labels, chances[name], weights)
        kept = min(losses, key=losses.get)
        best = best_constant(labels, weights)
        print(f"{power:<7}{weights[0]:<13.2f}{weights[1]:<13.2f}{best:<25.2f}{losses['step 300']:<10.3f}{losses['step 500']:<10.3f}{kept}")
    print("\nOK")
