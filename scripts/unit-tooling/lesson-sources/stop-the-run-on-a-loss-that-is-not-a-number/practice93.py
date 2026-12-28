"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/stop-the-run-on-a-loss-that-is-not-a-number/python/src/finite_loss')
solution = (pkg / 'solution.py').read_text(encoding='utf-8')
assert 'NAN = float("nan")      # the float that stands for "not a number"\n' in solution

top = '''import math
import sys

NAN = float("nan")      # the float that stands for "not a number"
INF = float("inf")      # the float for infinity
# the losses of a run that was started again: the first one is logged before there is anything to average
LOSSES = [NAN, 1.21, 1.14, 1.19, 1.08, 1.11]


'''
starter_doc = '''"""Practice: change one behavior of the worked example.

The job keeps the checkpoint of the step with the lowest loss. As the
file is written, best asks min for the lowest loss. But min compares,
and a comparison with NaN is always False: when the first loss is NaN,
min never finds anything lower, and best keeps step 1. Change best so
that it gives the step with the lowest loss among the losses that are
finite numbers, counted from 1, and None when there is no such loss.

Hint: go through the losses with enumerate, pass over a loss when
math.isfinite says False, and remember the step of the lowest one so
far. Start with None for "no step yet".

Expected: the lowest loss is 1.08, at step 5.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: the lowest loss among the losses
that are finite numbers. Everything outside the marked region is the
practice starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def best(losses):
    """Your change goes here. As shipped: the step of the lowest loss, as min sees it."""
    return losses.index(min(losses)) + 1
'''
answer = '''# --- answer begins ---
def best(losses):
    """The step with the lowest loss among the losses that are finite
    numbers, counted from 1, and None when there is none. Of equal
    losses, the earlier step."""
    found = None
    for step, loss in enumerate(losses, start=1):
        if math.isfinite(loss) and (found is None or loss < losses[found - 1]):
            found = step
    return found
# --- answer ends ---
'''
main = '''

if __name__ == "__main__":
    got = best([NAN, 2.0, 1.5, 1.8])
    if got != 3:
        print(f"NOT OK: the lowest loss is 1.5, at step 3; a loss that is not a number is passed over; got {got!r}")
        sys.exit(1)
    got = best([3.0, -INF, 2.0])
    if got != 3:
        print(f"NOT OK: minus infinity is no loss to keep, so the best step is 3; got {got!r}")
        sys.exit(1)
    got = best([NAN, INF])
    if got is not None:
        print(f"NOT OK: with no finite loss there is no best step: None; got {got!r}")
        sys.exit(1)

    print(f"{len(LOSSES)} losses of a run that was started again\\n")
    print(f"{'step':<6}loss")
    for step, loss in enumerate(LOSSES, start=1):
        print(f"{step:<6}{loss:.2f}")
    step = best(LOSSES)
    print(f"\\nthe lowest loss is {LOSSES[step - 1]:.2f}, at step {step}")
    print("\\nOK")
'''
(pkg / 'starter.py').write_text(starter_doc + top + stub + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + answer + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Finite loss lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every decision against one made another way. tests/test_measurements.py holds
the seeded property checks and the measurement of what shipped. Nothing else is
needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "stop-the-run-on-a-loss-that-is-not-a-number"
version = "0.1.0"
description = "Ask whether a training loss is a finite number before comparing it with a limit, because every comparison with NaN is false: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')
