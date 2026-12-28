"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/halve-the-field-at-each-rung-of-a-search/python/src/rung_halving')

top = '''import math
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


'''
starter_doc = '''"""Practice: change one behavior of the worked example.

A learning rate that is too high can make a loss that is not a number,
which Python writes nan. Every comparison with nan is false, so a list
with a nan in it has no sorted order, and what sort makes of it depends
on where the nan stood. Here trial 8 leads after 1 epoch and reports nan
from then on. As shipped it keeps its place at the head of the field at
every rung, and wins the search. Change sort_value so that a loss that
is not a number is ranked behind every number. math.isnan tells whether
a number is nan, and math.inf is greater than every number.

Expected:   the winner is trial 6, with a loss of 0.345, for 20 epochs
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: a loss that is not a number is
ranked behind every number, so the trial that reports it stops at the
next rung. Everything outside the marked region is the practice starter,
unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def sort_value(loss):
    """Your change goes here. As shipped: a loss is ranked by itself,
    also when it is not a number."""
    return loss


'''
answer = '''# --- answer begins ---
def sort_value(loss):
    """The number that a loss is ranked by: the loss itself, and
    infinity for a loss that is not a number, which puts it behind
    every number."""
    if math.isnan(loss):
        return math.inf
    return loss
# --- answer ends ---


'''
main = '''def ranked(losses, field, epoch):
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
'''
(pkg / 'starter.py').write_bytes((starter_doc + top + stub + main).encode('utf-8'))
(pkg / 'practice_answer.py').write_bytes((answer_doc + top + answer + main).encode('utf-8'))
(pkg / '__init__.py').write_bytes(b'''"""Rung halving lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every function. tests/test_measurements.py runs the same functions on seeded
searches over made-up learning curves. Nothing else is needed.
"""
''')
for name in ('starter.py', 'practice_answer.py'):
    text = (pkg / name).read_text(encoding='utf-8')
    assert text.isascii(), name
    assert all(len(line) <= 100 for line in text.splitlines()), [line for line in text.splitlines() if len(line) > 100]
print('practice files written')
