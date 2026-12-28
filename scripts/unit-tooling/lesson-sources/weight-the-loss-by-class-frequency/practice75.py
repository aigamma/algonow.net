"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/weight-the-loss-by-class-frequency/python/src/class_weights')
solution = (pkg / 'solution.py').read_text(encoding='utf-8')
data = solution[solution.index("THRESHOLD = 0.5"):solution.index("def class_weights(labels):")]
assert data.endswith('    return -math.log(1 - chance)\n\n\n'), repr(data[-60:])
rest = solution[solution.index("def loss_shipped(labels, chances):"):solution.index('if __name__ == "__main__":')]
assert rest.endswith('    return found + false_alarms, found, false_alarms\n\n\n'), repr(rest[-60:])

top = '''import math
import sys

'''
starter_doc = '''"""Practice: change one behavior of the worked example.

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
'''
answer_doc = '''"""Answer to the practice variation: the weight of a class, raised to a
power. Everything outside the marked region is the practice starter,
unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def class_weights(labels, power):
    """Your change goes here. As shipped the power is not looked at, and
    every class gets its full weight."""
    counts = {}
    for label in labels:
        counts[label] = counts.get(label, 0) + 1
    weights = {}
    for label in counts:
        weights[label] = len(labels) / (len(counts) * counts[label])
    return weights
'''
answer = '''# --- answer begins ---
def class_weights(labels, power):
    """The weight of each class: the number of tickets, divided by the
    number of classes times the count of the class, and that raised to
    the power. A power of 1 is the full weight, and a power of 0 is no
    weight at all."""
    counts = {}
    for label in labels:
        counts[label] = counts.get(label, 0) + 1
    weights = {}
    for label in counts:
        weights[label] = (len(labels) / (len(counts) * counts[label])) ** power
    return weights
# --- answer ends ---
'''
main = '''

''' + rest + '''def rounded(weights):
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
    print(f"\\n{'power':<7}{'weight of 0':<13}{'weight of 1':<13}{'one chance does best at':<25}{'step 300':<10}{'step 500':<10}keeps")
    for power in [0, 0.5, 1]:
        weights = class_weights(labels, power)
        losses = {}
        for name in chances:
            losses[name] = loss_weighted(labels, chances[name], weights)
        kept = min(losses, key=losses.get)
        best = best_constant(labels, weights)
        print(f"{power:<7}{weights[0]:<13.2f}{weights[1]:<13.2f}{best:<25.2f}{losses['step 300']:<10.3f}{losses['step 500']:<10.3f}{kept}")
    print("\\nOK")
'''
(pkg / 'starter.py').write_text(starter_doc + top + data + stub + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + data + answer + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Class weights lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every loss against one found another way, class by class, and the best single
chance against a search over a thousand values. tests/test_measurements.py
holds the seeded property checks and the measurement of what shipped. Nothing
else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "weight-the-loss-by-class-frequency"
version = "0.1.0"
description = "Weight each example of a rare class so that the classes weigh the same in total, and compare the checkpoint that each loss keeps: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')
