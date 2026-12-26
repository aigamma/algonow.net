"""Worked example: weight the loss by the frequency of each class.

Orbit fine-tunes a classifier that says whether a support ticket needs a
person. One ticket in ten does. The run kept the checkpoint with the
lowest evaluation loss, and that checkpoint flags nothing: it gives every
ticket a chance near one in ten, which is a low loss on the eighteen
tickets that need nobody and a high loss on only two. It was 90 percent
accurate and useless. This file weights each ticket by its class, so that
the two classes weigh the same in total, and the loss then prefers the
checkpoint that finds the tickets.

Input: twenty tickets with their labels, and the chance that each of two
checkpoints gives to "needs a person", all inline.
Output: the weights, both losses of each checkpoint, what each checkpoint
flags, and the checkpoint that each loss keeps.
Run alone: python solution.py
"""
import math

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


def class_weights(labels):
    """The weight of each class: the number of tickets, divided by the
    number of classes times the count of the class. Each class then
    weighs the same in total."""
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


if __name__ == "__main__":
    labels = []
    chances = {"step 300": [], "step 500": []}
    for ticket, label, early, late in TICKETS:
        labels.append(label)
        chances["step 300"].append(early)
        chances["step 500"].append(late)
    need = sum(labels)
    weights = class_weights(labels)
    plain_weights = {0: 1.0, 1: 1.0}
    print(f"{len(labels)} tickets, {need} of them need a person")
    print(f"weights: {weights[0]:.2f} for a ticket that needs nobody, and {weights[1]:.2f} for one that needs a person")
    print(f"each class weighs {weights[0] * (len(labels) - need):.1f} in total")

    print(f"\n{'checkpoint':<12}{'plain loss':<12}{'weighted loss':<15}{'flags':<7}{'found':<8}{'false alarms':<14}accuracy")
    plain = {}
    weighted = {}
    for name in chances:
        plain[name] = loss_shipped(labels, chances[name])
        weighted[name] = loss_weighted(labels, chances[name], weights)
        flagged, found, false_alarms = flags(labels, chances[name])
        share = (found + len(labels) - need - false_alarms) / len(labels)
        print(f"{name:<12}{plain[name]:<12.3f}{weighted[name]:<15.3f}{flagged:<7}{found} of {need:<3}{false_alarms:<14}{share:.1%}")

    kept_shipped = min(plain, key=plain.get)
    kept_weighted = min(weighted, key=weighted.get)
    found_shipped = flags(labels, chances[kept_shipped])[1]
    found_weighted = flags(labels, chances[kept_weighted])[1]
    print(f"\nas shipped, the lower plain loss keeps {kept_shipped}, which finds {found_shipped} of {need}")
    print(f"with the weights, the lower loss keeps {kept_weighted}, which finds {found_weighted} of {need}")
    plain_best = best_constant(labels, plain_weights)
    weighted_best = best_constant(labels, weights)
    print(f"one chance for every ticket does best at {plain_best:.2f} by the plain loss, and at {weighted_best:.2f} by the weighted loss")

    assert kept_shipped == "step 300" and kept_weighted == "step 500"
    assert abs(weights[0] * 18 - weights[1] * 2) < 1e-9, "the two classes weigh the same in total"
    assert abs(loss_weighted(labels, chances["step 300"], plain_weights) - plain["step 300"]) < 1e-12, "with a weight of 1 for both, it is the plain mean"
    assert abs(best_constant(labels, weights) - 0.5) < 1e-9
    print("\nOK")
