"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/average-the-checkpoints-since-the-loss-settled/python/src/settled_average')
solution = (pkg / 'solution.py').read_text(encoding='utf-8')

def block(start, end):
    return solution[solution.index(start):solution.index(end)]

data = block('# The two weights of the classifier', 'def loss(weights, rows):')
shared = block('def loss(weights, rows):', 'def as_shipped(checkpoints):')
assert '[2.30, -1.93], [2.22, -1.88], [2.83, -1.62], [2.07, -1.99],' in data and 'strict=True' in shared

top = 'import math\nimport sys\n\nFIRST = 4        # the place of the checkpoint at which the loss settled\n\n' + data + shared
starter_doc = '''"""Practice: change one behavior of the worked example.

Orbit's disk keeps only the three latest checkpoints, so the checkpoints
since the loss settled are gone by the end of the run. Their average has
to be kept up to date in memory: one mean, and a count. As shipped, update
returns the point halfway between the mean and the new checkpoint. That is
the mean of two checkpoints, but not of three: the newest one always
counts for a half. Change update so that every checkpoint counts the same.

Expected: kept up to date over checkpoints 5 to 12: [2.24, -1.63], loss 0.323
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: the mean is kept up to date so that
every checkpoint counts the same. Everything outside the marked region is
the practice starter, unchanged.
Run alone: python practice_answer.py
"""
'''
halves = '''def by_halves(mean, count, checkpoint):
    """What shipped, kept for the comparison: the point halfway between the
    mean and the new checkpoint."""
    if count == 0:
        return list(checkpoint)
    new = []
    for old, value in zip(mean, checkpoint):
        new.append((old + value) / 2)
    return new


'''
stub = '''def update(mean, count, checkpoint):
    """Your change goes here. The mean of count checkpoints, brought up to
    date with one more. As shipped: halfway between the mean and the new
    checkpoint, like by_halves."""
    if count == 0:
        return list(checkpoint)
    new = []
    for old, value in zip(mean, checkpoint):
        new.append((old + value) / 2)
    return new


'''
answer = '''# --- answer begins ---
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


'''
rest = '''def kept_up_to_date(checkpoints, step):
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


'''
main = '''if __name__ == "__main__":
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
'''
(pkg / 'starter.py').write_text(starter_doc + top + halves + stub + rest + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + halves + answer + rest + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Settled average lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
the average against one made another way. tests/test_measurements.py averages
the checkpoints of a hundred seeded runs. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "average-the-checkpoints-since-the-loss-settled"
version = "0.1.0"
description = "Average the checkpoints of one run since its loss settled, number by number, and evaluate the average: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')
