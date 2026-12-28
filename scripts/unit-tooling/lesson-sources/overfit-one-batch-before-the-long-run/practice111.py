"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/overfit-one-batch-before-the-long-run/python/src/one_batch')
solution = (pkg / 'solution.py').read_text(encoding='utf-8')

def block(start, end):
    return solution[solution.index(start):solution.index(end)]

data = block('# one batch: two numbers that describe a ticket', 'SHOWN = ')
functions = block('def predict(weights, features):', 'def overfit(step_of, batch, steps):')
assert 'def step(weights, batch, rate):' in functions and 'TINY = 1e-12' in data

top = 'import math\nimport sys\n\n' + data + '\n\n' + functions
starter_doc = '''"""Practice: change one behavior of the worked example.

The check takes all of its steps, whether the loop needs them or not.
How many does a loop that works need? Change needed so that it stops at
the first step after which the loss on the batch is under the bar, and
returns the number of that step; and so that it returns None when the
steps up to the limit are not enough. As the file is written, needed
takes every step and returns the limit.

Expected: the repaired step is under the bar after 101 steps.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: the number of the first step after
which the loss on the batch is under the bar, or None. Everything outside
the marked region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def needed(step_of, batch, limit):
    """Your change goes here. As shipped: every step up to the limit is
    taken, and the limit is returned."""
    weights = [0.0] * (len(batch[0][0]) + 1)
    for count in range(1, limit + 1):
        weights = step_of(weights, batch, RATE)
    return limit


'''
answer = '''# --- answer begins ---
def needed(step_of, batch, limit):
    """The number of the first step after which the loss on the batch is
    under the bar. None when `limit` steps are not enough."""
    weights = [0.0] * (len(batch[0][0]) + 1)
    for count in range(1, limit + 1):
        weights = step_of(weights, batch, RATE)
        if loss_of(weights, batch) < BAR:
            return count
    return None
# --- answer ends ---


'''
main = '''if __name__ == "__main__":
    got = needed(step, BATCH, 300)
    if got != 101:
        print(f"NOT OK: the repaired step is under the bar after 101 steps; got {got}")
        sys.exit(1)
    got = needed(step_as_shipped, BATCH, 300)
    if got is not None:
        print(f"NOT OK: the step as shipped never gets under the bar, so None; got {got}")
        sys.exit(1)
    got = needed(step, BATCH, 101)
    if got != 101:
        print(f"NOT OK: with a limit of 101 the last step still counts: 101; got {got}")
        sys.exit(1)
    got = needed(step, BATCH, 100)
    if got is not None:
        print(f"NOT OK: with a limit of 100 the loop is one step short, so None; got {got}")
        sys.exit(1)

    print(f"one batch of {len(BATCH)} examples, a bar of {BAR:.2f}, and at most {STEPS} steps\\n")
    for name, step_of in (("repaired", step), ("as shipped", step_as_shipped)):
        count = needed(step_of, BATCH, STEPS)
        if count is None:
            print(f"{name}: not under the bar after {STEPS} steps")
        else:
            print(f"{name}: under the bar after {count} steps")
    print("\\nOK")
'''
(pkg / 'starter.py').write_text(starter_doc + top + stub + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + answer + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""One batch lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
the loss and its slopes against ones made another way.
tests/test_measurements.py runs the check on seeded batches, with loops and
batches that are broken in known ways. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "overfit-one-batch-before-the-long-run"
version = "0.1.0"
description = "Train on one small batch alone before a long run, and do not start the run when the loss on that batch does not fall under a bar: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')
