"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/know-the-loss-a-fresh-model-should-start-from/python/src/first_loss')

top = '''import math
import sys

TOLERANCE = 0.1       # a tenth of the loss that is expected
# how common each class is among the tickets: 70, 20, and 10 in 100
SHARES = [0.7, 0.2, 0.1]

# what the fresh model gives for one batch of twenty tickets: its last
# layer starts with the logarithm of the share of each class, so every
# ticket gets the same three scores; and the class that is right
SCORES = [math.log(0.7), math.log(0.2), math.log(0.1)]
BATCH = [(SCORES, 0), (SCORES, 0), (SCORES, 1), (SCORES, 0), (SCORES, 0),
         (SCORES, 2), (SCORES, 0), (SCORES, 0), (SCORES, 0), (SCORES, 1),
         (SCORES, 0), (SCORES, 0), (SCORES, 0), (SCORES, 2), (SCORES, 0),
         (SCORES, 0), (SCORES, 1), (SCORES, 0), (SCORES, 0), (SCORES, 0)]


def chances(scores):
    """Scores to chances that add up to 1. The highest score is taken off
    first, so that no power is too large to hold."""
    top = max(scores)
    powers = []
    for score in scores:
        powers.append(math.exp(score - top))
    total = sum(powers)
    out = []
    for power in powers:
        out.append(power / total)
    return out


def loss(scores, label):
    """The loss of one example: minus the logarithm of the chance that
    the model gives to the class that is right."""
    return -math.log(chances(scores)[label])


def loss_of(batch):
    """The loss of a batch: the mean over its examples."""
    total = 0.0
    for scores, label in batch:
        total += loss(scores, label)
    return total / len(batch)


def verdict(first, expected, tolerance):
    """go when the first loss is within the tolerance of the loss that is
    expected, over it or under it, and stop when not."""
    if abs(first - expected) <= tolerance * expected:
        return "go"
    return "stop"


'''
starter_doc = '''"""Practice: change one behavior of the worked example.

Orbit's tickets are not equally common: 70 in 100 are about billing, 20
about login, and 10 about shipping. So the last layer of the fresh model
is started with those shares, and a fresh model that knows only the
shares has a lower loss than one that knows nothing. As the file is
written, the first loss is still compared with the logarithm of the
number of classes, and a start that is right is stopped. Change
expected_loss so that it gives the loss of a model that knows only the
shares: for each class, its share times minus the logarithm of its
share, added up.

Expected: 3 classes with shares of 0.7, 0.2, and 0.1: knowing only these gives a loss of 0.802
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: the loss that is expected is that
of a model that knows only how common each class is. Everything outside
the marked region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def expected_loss(shares):
    """Your change goes here. As shipped: the loss of a model that gives
    every class the same chance, whatever the shares are."""
    return math.log(len(shares))


'''
answer = '''# --- answer begins ---
def expected_loss(shares):
    """The loss of a model that knows only how common each class is: for
    each class, its share times minus the logarithm of its share, added
    up. A class that never comes adds nothing."""
    total = 0.0
    for share in shares:
        if share > 0:
            total -= share * math.log(share)
    return total
# --- answer ends ---


'''
main = '''if __name__ == "__main__":
    first = loss_of(BATCH)
    expected = expected_loss(SHARES)
    if verdict(first, expected, TOLERANCE) != "go":
        print(f"NOT OK: the fresh model starts at {first:.3f}, and that is right for these "
              f"shares; {expected:.3f} was expected")
        sys.exit(1)
    even = expected_loss([0.25, 0.25, 0.25, 0.25])
    if abs(even - math.log(4)) > 1e-9:
        print(f"NOT OK: four classes that are equally common give the logarithm of 4, "
              f"{math.log(4):.3f}; this gives {even:.3f}")
        sys.exit(1)
    try:
        gone = expected_loss([0.5, 0.5, 0.0])
    except ValueError:
        print("NOT OK: a class that never comes has a share of 0, which has no logarithm")
        sys.exit(1)
    if abs(gone - math.log(2)) > 1e-9:
        print(f"NOT OK: a class that never comes adds nothing: {math.log(2):.3f}, not {gone:.3f}")
        sys.exit(1)

    print(f"{len(SHARES)} classes with shares of 0.7, 0.2, and 0.1: knowing only these gives "
          f"a loss of {expected:.3f}")
    print(f"the fresh model starts at {first:.3f}: {verdict(first, expected, TOLERANCE)}")
    print(f"against the logarithm of {len(SHARES)}, {math.log(len(SHARES)):.3f}, the same start "
          f"would be a {verdict(first, math.log(len(SHARES)), TOLERANCE)}")
    print("OK")
'''
(pkg / 'starter.py').write_text(starter_doc + top + stub + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + answer + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""First loss lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every function. tests/test_measurements.py trains a small seeded classifier
with the same functions. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "know-the-loss-a-fresh-model-should-start-from"
version = "0.1.0"
description = "The first loss of a fresh classifier compared with the logarithm of the number of classes before any step is taken, so that a loss that was summed and not averaged is found at once: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')
