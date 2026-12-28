"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/plan-the-looks-before-the-first-look/python/src/planned_looks')

top = '''import math
import statistics
import sys

# ten looks at another evaluation of two prompts on the same tickets: the
# tickets so far, how many of them only prompt A got right, and how many
# only prompt B got right
LOOKS = [
    (50, 8, 12), (100, 16, 24), (150, 25, 37), (200, 33, 49), (250, 42, 63),
    (300, 50, 75), (350, 59, 88), (400, 68, 100), (450, 77, 113), (500, 85, 125),
]
ALARM = 0.05  # the chance of calling a difference where there is none


def apart(only_a, only_b):
    """How far apart the prompts are, in units of what chance alone
    does. A ticket that both got right, or both got wrong, says nothing.
    Each of the others would be a coin toss if the prompts were equal."""
    if only_a + only_b == 0:
        return 0.0
    return (only_b - only_a) / math.sqrt(only_a + only_b)


def bound_for(looks, alarm):
    """The bound for each of several looks that share one chance of a
    false alarm. For one look and 0.05 it is the well-known 1.96."""
    return statistics.NormalDist().inv_cdf(1 - alarm / (2 * looks))


def first_beyond(looks, bounds):
    """The first look at which the prompts are at least as far apart as
    the bound of that look: its number, its tickets, and how far apart.
    None if no look is."""
    for number, bound in enumerate(bounds, start=1):
        tickets, only_a, only_b = looks[number - 1]
        distance = apart(only_a, only_b)
        if abs(distance) >= bound:
            return number, tickets, distance
    return None


'''
starter_doc = '''"""Practice: change one behavior of the worked example.

The looks need not share the chance of a false alarm in equal parts. An
early look has few tickets, so little is lost by giving it a small
share, and the last look can have the largest. As the file is written,
bounds gives every look the same share, and no look of this evaluation
is beyond its bound. Change bounds so that the share of a look is in
proportion to its number: of ten looks the first gets 1 part in 55 and
the last 10 parts. The shares still add up to the one chance.

Expected: look 10, after 500 tickets, is at 2.76
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: the share of a look is in proportion
to its number, so the bounds go down from look to look. Everything
outside the marked region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def bounds(count, alarm):
    """Your change goes here. As shipped: every look gets the same share
    of the chance of a false alarm."""
    out = []
    for number in range(1, count + 1):
        share = alarm / count
        out.append(statistics.NormalDist().inv_cdf(1 - share / 2))
    return out


'''
answer = '''# --- answer begins ---
def bounds(count, alarm):
    """The share of a look is in proportion to its number. The numbers
    from 1 to count add up to count * (count + 1) / 2, so the shares add
    up to the whole chance."""
    parts = count * (count + 1) / 2
    out = []
    for number in range(1, count + 1):
        share = alarm * number / parts
        out.append(statistics.NormalDist().inv_cdf(1 - share / 2))
    return out
# --- answer ends ---


'''
main = '''if __name__ == "__main__":
    try:
        planned = bounds(len(LOOKS), ALARM)
    except statistics.StatisticsError:
        print("NOT OK: a look with a share of nothing has no bound; "
              "the first look has the number 1")
        sys.exit(1)
    spent = 0.0
    for bound in planned:
        spent += 2 * (1 - statistics.NormalDist().cdf(bound))
    if abs(spent - ALARM) > 1e-9:
        print(f"NOT OK: the bounds spend a chance of {spent:.4f}, and the looks share one of "
              f"{ALARM}; the shares add up to the whole chance, and no more")
        sys.exit(1)
    for number in range(1, len(planned)):
        if planned[number] >= planned[number - 1]:
            print(f"NOT OK: the bound of look {number + 1} is {planned[number]:.2f}, no lower than "
                  f"that of look {number}; the share of a look grows with its number")
            sys.exit(1)
    if round(planned[0], 2) != 3.32 or round(planned[-1], 2) != 2.61:
        print(f"NOT OK: the bounds go from {planned[0]:.2f} to {planned[-1]:.2f}; with shares in "
              "proportion to the number of the look they go from 3.32 to 2.61")
        sys.exit(1)

    found = first_beyond(LOOKS, planned)
    number, tickets, distance = found
    print(f"{len(LOOKS)} looks, and bounds from {planned[0]:.2f} down to {planned[-1]:.2f}")
    print(f"look {number}, after {tickets} tickets, is at {distance:.2f}: beyond its bound")
    same = [bound_for(len(LOOKS), ALARM)] * len(LOOKS)
    if first_beyond(LOOKS, same) is None:
        print(f"with the same share for every look the bound is {same[0]:.2f}, "
              "and no look is beyond it")
    print("OK")
'''
(pkg / 'starter.py').write_text(starter_doc + top + stub + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + answer + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Planned looks lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every function. tests/test_measurements.py runs two thousand seeded evaluations
with the same functions. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "plan-the-looks-before-the-first-look"
version = "0.1.0"
description = "The looks at a running comparison are counted before the first one and share one chance of a false alarm, so the first look that wins does not end it: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')
