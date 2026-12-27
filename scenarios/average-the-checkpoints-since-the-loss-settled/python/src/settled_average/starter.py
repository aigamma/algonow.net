"""Practice: change one behavior of the worked example.

Orbit's disk keeps only the three latest checkpoints, so the checkpoints
since the loss settled are gone by the end of the run. Their average has
to be kept up to date in memory: one mean, and a count. As shipped, update
returns the point halfway between the mean and the new checkpoint. That is
the mean of two checkpoints, but not of three: the newest one always
counts for a half. Change update so that every checkpoint counts the same.

Expected: kept up to date over checkpoints 5 to 12: [2.24, -1.63], loss 0.323
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import math
import sys

FIRST = 4        # the place of the checkpoint at which the loss settled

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


def by_halves(mean, count, checkpoint):
    """What shipped, kept for the comparison: the point halfway between the
    mean and the new checkpoint."""
    if count == 0:
        return list(checkpoint)
    new = []
    for old, value in zip(mean, checkpoint):
        new.append((old + value) / 2)
    return new


def update(mean, count, checkpoint):
    """Your change goes here. The mean of count checkpoints, brought up to
    date with one more. As shipped: halfway between the mean and the new
    checkpoint, like by_halves."""
    if count == 0:
        return list(checkpoint)
    new = []
    for old, value in zip(mean, checkpoint):
        new.append((old + value) / 2)
    return new


def kept_up_to_date(checkpoints, step):
    """The checkpoints taken one at a time, as they come. A mean and a
    count are all that is kept."""
    mean = []
    count = 0
    for checkpoint in checkpoints:
        mean = step(mean, count, checkpoint)
        count += 1
    return mean


def near(one, other):
    """Whether two lists of numbers are the same but for rounding."""
    if len(one) != len(other):
        return False
    for left, right in zip(one, other):
        if abs(left - right) > 1e-9:
            return False
    return True


if __name__ == "__main__":
    got = update([], 0, [4.0, -2.0])
    if not near(got, [4.0, -2.0]):
        print(f"NOT OK: the mean of one checkpoint is that checkpoint; got {got}")
        sys.exit(1)
    got = update([4.0, -2.0], 1, [2.0, 0.0])
    if not near(got, [3.0, -1.0]):
        print(f"NOT OK: the mean of two checkpoints lies halfway between them; got {got}")
        sys.exit(1)
    got = update([3.0, -1.0], 2, [0.0, 5.0])
    if not near(got, [2.0, 1.0]):
        print(f"NOT OK: the mean of three checkpoints is [2.0, 1.0]; got {got}")
        sys.exit(1)
    given = [3.0, -1.0]
    update(given, 2, [0.0, 5.0])
    if given != [3.0, -1.0]:
        print(f"NOT OK: update leaves the mean it was given alone; it is now {given}")
        sys.exit(1)

    tail = CHECKPOINTS[FIRST:]
    mean = kept_up_to_date(tail, update)
    halves = kept_up_to_date(tail, by_halves)
    print(f"kept up to date over checkpoints {FIRST + 1} to {len(CHECKPOINTS)}: "
          f"[{mean[0]:.2f}, {mean[1]:.2f}], loss {loss(mean, ROWS):.3f}")
    print(f"by halves, the newest checkpoint counts for a half: "
          f"[{halves[0]:.2f}, {halves[1]:.2f}], loss {loss(halves, ROWS):.3f}")
    assert near(mean, average(tail)), "the same as the average of all of them at once"
    print("OK")
