"""Answer to the practice variation: the mean is kept up to date so that
every checkpoint counts the same. Everything outside the marked region is
the practice starter, unchanged.
Run alone: python practice_answer.py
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


# --- answer begins ---
def update(mean, count, checkpoint):
    """The mean of count checkpoints, brought up to date with one more:
    every number moves toward the new one by one part in count plus one,
    so that all the checkpoints count the same."""
    if count == 0:
        return list(checkpoint)
    new = []
    for old, value in zip(mean, checkpoint):
        new.append(old + (value - old) / (count + 1))
    return new
# --- answer ends ---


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
