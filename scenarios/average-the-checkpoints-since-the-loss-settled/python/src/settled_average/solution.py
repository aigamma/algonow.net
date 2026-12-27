"""Average the checkpoints since the loss settled, not every checkpoint on disk.

Orbit fine-tunes a small classifier that marks support tickets as urgent,
and saves a checkpoint every twenty steps. The steps are noisy, so the
last checkpoints wander around the best weights, and the one that happens
to be last is the one that ships. Someone had read that an average of
checkpoints is better than any one of them, and averaged every checkpoint
in the folder. The average came out worse than the last checkpoint, and
the idea was dropped. But the first checkpoints were saved while the loss
was still falling, far from where the run ended, and they pulled the
average back toward the start.

The rule: checkpoints of one run are averaged number by number. Only the
checkpoints since the loss settled go into the average. And the average is
evaluated like any checkpoint before it ships.

Run alone: python solution.py
"""
import math

WITHIN = 0.10    # the loss has settled once it is within 10 percent of the lowest of the run

# The two weights of the classifier, saved twelve times in one run.
CHECKPOINTS = [
    [-7.21, 3.01], [-2.23, 1.16], [0.41, -0.57], [0.94, -1.48],
    [1.81, -1.39], [2.19, -1.31], [2.58, -1.14], [1.89, -1.81],
    [2.30, -1.93], [2.22, -1.88], [2.83, -1.62], [2.07, -1.99],
]

# Sixteen tickets that the run never trained on: two features of each, and
# the right answer, 1 for urgent and 0 for not.
ROWS = [
    (1.8, 0.5, 1), (-0.1, -1.2, 1), (-1.2, -1.7, 0), (1.3, -0.6, 1),
    (0.1, -0.4, 0), (0.5, -1.9, 1), (0.1, 1.2, 0), (-0.8, 1.6, 0),
    (1.6, 0.1, 1), (-0.8, 0.9, 0), (-1.9, -1.8, 0), (-1.0, -0.9, 1),
    (-1.1, -0.5, 0), (1.2, 0.0, 1), (-0.8, -0.7, 1), (0.9, -1.2, 1),
]


def loss(weights, rows):
    """How wrong a checkpoint is on the rows: the mean of minus the
    logarithm of the chance that it gives to each right answer. Lower is
    better."""
    total = 0.0
    for first, second, answer in rows:
        score = weights[0] * first + weights[1] * second
        if answer == 0:
            score = -score
        total += math.log(1 + math.exp(-score))
    return total / len(rows)


def average(checkpoints):
    """One checkpoint that is the mean of the given ones, number by number.
    The star hands each checkpoint to zip on its own, so zip gives all the
    first numbers, then all the second ones. With strict=True it refuses
    checkpoints of different lengths."""
    mean = []
    for column in zip(*checkpoints, strict=True):
        mean.append(sum(column) / len(column))
    return mean


def as_shipped(checkpoints):
    """What shipped: the average of every checkpoint in the folder."""
    return average(checkpoints)


def settled(losses, within):
    """The place of the first checkpoint whose loss is within the given
    share of the lowest loss of the run."""
    limit = min(losses) * (1 + within)
    place = 0
    while losses[place] > limit:
        place += 1
    return place


def since_settled(checkpoints, losses, within):
    """The rule: the average of the checkpoints since the loss settled,
    and the place of the first of them."""
    first = settled(losses, within)
    return average(checkpoints[first:]), first


if __name__ == "__main__":
    losses = []
    for weights in CHECKPOINTS:
        losses.append(loss(weights, ROWS))
    count = len(CHECKPOINTS)
    print(f"{count} checkpoints of one run, and the loss of each on {len(ROWS)} rows")
    print("  checkpoint         weights    loss")
    for number, (weights, value) in enumerate(zip(CHECKPOINTS, losses), start=1):
        print(f"  {number:>10}  [{weights[0]:5.2f}, {weights[1]:5.2f}]  {value:6.3f}")

    last = losses[-1]
    everything = as_shipped(CHECKPOINTS)
    mean, first = since_settled(CHECKPOINTS, losses, WITHIN)
    shipped, ruled = loss(everything, ROWS), loss(mean, ROWS)
    print()
    print(f"the last checkpoint: loss {last:.3f}")
    print(f"as shipped, the average of all {count}: [{everything[0]:.2f}, {everything[1]:.2f}], "
          f"loss {shipped:.3f}: {100 * (shipped - last) / last:.0f} percent higher than the last")
    print(f"the loss settled at checkpoint {first + 1}: within {100 * WITHIN:.0f} percent "
          f"of the lowest, {min(losses):.3f}")
    print(f"with the rule, the average of checkpoints {first + 1} to {count}: "
          f"[{mean[0]:.2f}, {mean[1]:.2f}], loss {ruled:.3f}: the lowest of all")

    refused = False
    try:
        average([[1.0, 2.0], [3.0]])
    except ValueError:
        refused = True

    assert refused, "checkpoints of different lengths are refused"
    assert average([CHECKPOINTS[0]]) == CHECKPOINTS[0], "the average of one checkpoint is itself"
    assert shipped > last, "as shipped the average is worse than the last checkpoint"
    assert first == 4, "the loss settled at the fifth checkpoint"
    assert ruled < min(losses), "the average since then is better than every single checkpoint"
    assert CHECKPOINTS[0] == [-7.21, 3.01] and count == 12, "the checkpoints are as they were"
    print("OK")
