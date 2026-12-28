"""Answer to the practice variation: a loss that is not a number is
ranked behind every number, so the trial that reports it stops at the
next rung. Everything outside the marked region is the practice starter,
unchanged.
Run alone: python practice_answer.py
"""
import math
import sys

EPOCHS = 8  # a full run
NAN = float("nan")  # what a trial reports when its loss is not a number

# trial: the loss after epochs 1 to 8, as in the worked example. But the
# learning rate of trial 8 is too high here: the trial leads after 1
# epoch, and from then on its loss is not a number.
LOSSES = {
    1: [0.911, 0.834, 0.753, 0.736, 0.703, 0.690, 0.667, 0.654],
    2: [0.817, 0.746, 0.680, 0.648, 0.629, 0.581, 0.571, 0.550],
    3: [0.712, 0.631, 0.565, 0.532, 0.516, 0.492, 0.472, 0.457],
    4: [0.610, 0.538, 0.494, 0.475, 0.429, 0.419, 0.400, 0.393],
    5: [0.542, 0.471, 0.429, 0.403, 0.376, 0.361, 0.356, 0.351],
    6: [0.456, 0.404, 0.376, 0.350, 0.353, 0.329, 0.335, 0.345],
    7: [0.448, 0.385, 0.388, 0.375, 0.393, 0.361, 0.376, 0.379],
    8: [0.431, NAN, NAN, NAN, NAN, NAN, NAN, NAN],
}


# --- answer begins ---
def sort_value(loss):
    """The number that a loss is ranked by: the loss itself, and
    infinity for a loss that is not a number, which puts it behind
    every number."""
    if math.isnan(loss):
        return math.inf
    return loss
# --- answer ends ---


def ranked(losses, field, epoch):
    """The trials of a field in the order of what their loss after an
    epoch is ranked by, the lowest first."""
    pairs = []
    for trial in field:
        pairs.append((sort_value(losses[trial][epoch - 1]), trial))
    pairs.sort()
    order = []
    for value, trial in pairs:
        order.append(trial)
    return order


def halving(losses, first=1, last=EPOCHS):
    """At each rung the better half of the field goes on, for twice as
    long. Gives the winner, the epochs paid for, and the rungs."""
    if not 1 <= first <= last:
        raise ValueError("the first rung lies between epoch 1 and the last epoch")
    field = list(losses)
    paid = 0  # the epoch up to which the field is trained
    spent = 0
    rungs = []
    epoch = first
    while True:
        spent += len(field) * (epoch - paid)
        paid = epoch
        field = ranked(losses, field, epoch)
        rungs.append((epoch, field))
        if epoch == last:
            return field[0], spent, rungs
        field = field[:max(1, len(field) // 2)]
        epoch = min(2 * epoch, last)


if __name__ == "__main__":
    got = ranked({1: [0.4], 2: [float("nan")], 3: [0.5]}, [1, 2, 3], 1)
    if got != [1, 3, 2]:
        print(f"NOT OK: losses of 0.4, nan and 0.5 are ranked as trials {got}; a loss that "
              "is not a number comes behind every number, so the order is [1, 3, 2]")
        sys.exit(1)
    got = ranked({1: [0.5], 2: [0.3], 3: [0.4], 4: [0.3]}, [1, 2, 3, 4], 1)
    if got != [2, 4, 3, 1]:
        print(f"NOT OK: losses of 0.5, 0.3, 0.4 and 0.3 are ranked as trials {got}; the "
              "numbers keep their order, the lowest first, so the order is [2, 4, 3, 1]")
        sys.exit(1)
    got = ranked({1: [float("nan")], 2: [1e+30], 3: [0.4]}, [1, 2, 3], 1)
    if got != [3, 2, 1]:
        print(f"NOT OK: losses of nan, 1e+30 and 0.4 are ranked as trials {got}; a very "
              "large loss is still a number, and nan comes behind it: [3, 2, 1]")
        sys.exit(1)
    winner, spent, rungs = halving(LOSSES)
    print("trial 8 leads after 1 epoch, and from then on its loss is not a number")
    for epoch, field in rungs:
        line = f"ranked after epoch {epoch}:"
        for trial in field:
            line += f" {trial}"
        print(line)
    print(f"the winner is trial {winner}, with a loss of {LOSSES[winner][-1]:.3f}, "
          f"for {spent} epochs")
    print("OK")
