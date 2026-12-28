"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/search-the-learning-rate-on-a-log-grid/python/src/log_grid')

top = '''import math
import random
import sys

LOW = 0.00001  # the lowest rate to try
HIGH = 1.0     # the highest
DRAWS = 20
STEPS = 20
SEED = 15301
# a stand-in for a fine-tune: a loss with a steep direction and a
# shallow one, and both begin at 1
STEEP = 100.0
SHALLOW = 1.0


def loss_after(rate, steps):
    """The loss after some steps of gradient descent at one rate. A step
    takes from each direction its slope times the rate."""
    steep = 1.0
    shallow = 1.0
    for step in range(steps):
        steep -= rate * STEEP * steep
        shallow -= rate * SHALLOW * shallow
    return (STEEP * steep * steep + SHALLOW * shallow * shallow) / 2


'''
starter_doc = '''"""Practice: change one behavior of the worked example.

A sweep need not be a grid. Rates that are drawn at random try a new
value every time, and a second sweep does not repeat the first. But the
draw has the fault that the grid had. As the file is written, every rate
between the two ends has the same chance, so nine draws in ten land
between 0.1 and 1. Change drawn so that the power of ten is what is
drawn, with the same chance for every power between the two ends, and
the rate is ten to that power.

Expected: in the five powers of ten, from 1e-05 up: 3 3 6 3 5
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: the power of ten is drawn, with the
same chance for every power between the two ends, and the rate is ten to
that power. Everything outside the marked region is the practice
starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def drawn(low, high, count, rng):
    """Your change goes here. As shipped: every rate between the two
    ends has the same chance."""
    rates = []
    for trial in range(count):
        rates.append(rng.uniform(low, high))
    return rates


'''
answer = '''# --- answer begins ---
def drawn(low, high, count, rng):
    """The power of ten is drawn, between the powers of the two ends,
    and the rate is ten to that power."""
    first = math.log10(low)
    last = math.log10(high)
    rates = []
    for trial in range(count):
        rates.append(10 ** rng.uniform(first, last))
    return rates
# --- answer ends ---


'''
main = '''if __name__ == "__main__":
    rates = drawn(LOW, HIGH, DRAWS, random.Random(SEED))
    if len(rates) != DRAWS:
        print(f"NOT OK: {len(rates)} rates were drawn, and the sweep has {DRAWS} trials")
        sys.exit(1)
    for rate in rates:
        if not LOW <= rate <= HIGH:
            print(f"NOT OK: a rate of {rate:.3g} was drawn, and the rates lie between "
                  f"{LOW:.0e} and {HIGH:.0e}; the power is drawn, and the rate is ten to it")
            sys.exit(1)
    counts = [0, 0, 0, 0, 0]  # the rates in each power of ten, from 0.00001 up
    for rate in rates:
        counts[min(math.floor(math.log10(rate)) + 5, 4)] += 1
    if max(counts) > DRAWS // 2 or counts.count(0) > 1:
        print(f"NOT OK: of {DRAWS} rates, {max(counts)} are in one power of ten and "
              f"{counts.count(0)} powers of ten have none; "
              "every power between the two ends has the same chance")
        sys.exit(1)
    best = rates[0]
    for rate in rates:
        if loss_after(rate, STEPS) < loss_after(best, STEPS):
            best = rate

    told = []
    for count in counts:
        told.append(str(count))
    print(f"{DRAWS} rates drawn at random between {LOW:.0e} and {HIGH:.0e}")
    print(f"in the five powers of ten, from {LOW:.0e} up: {' '.join(told)}")
    print(f"the best loss is {loss_after(best, STEPS):.2f}, at {best:.1e}")
    print("OK")
'''
(pkg / 'starter.py').write_text(starter_doc + top + stub + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + answer + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Log grid lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every function. tests/test_measurements.py runs the same sweeps on two hundred
seeded problems with a small real model. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "search-the-learning-rate-on-a-log-grid"
version = "0.1.0"
description = "The trials of a learning-rate sweep are equal steps apart in the power of ten, so that every power of ten gets a trial: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')
