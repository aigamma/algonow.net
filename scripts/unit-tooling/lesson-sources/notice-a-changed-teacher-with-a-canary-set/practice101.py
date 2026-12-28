"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/notice-a-changed-teacher-with-a-canary-set/python/src/canary_set')
solution = (pkg / 'solution.py').read_text(encoding='utf-8')
assert 'for old, new in zip(before, now, strict=True):' in solution

top = '''import sys

# the labels of the ten canary tickets at the start, and on the day the run was stopped
CANARY = ["refund", "billing", "login", "refund", "order",
          "login", "refund", "billing", "order", "refund"]
TODAY = ["billing", "billing", "order", "billing", "order",
         "login", "billing", "billing", "order", "refund"]


'''
starter_doc = '''"""Practice: change one behavior of the worked example.

When the canary stops a run, the next question is what changed. As the
file is written, moved counts the changed labels by what they were, so
it says that refund tickets changed, and not what they became. Change
moved so that it counts by the pair: what a label was, and what it
became.

Hint: a pair in round brackets can be the key of a dictionary:
counts[(old, new)] = counts.get((old, new), 0) + 1.

Expected: refund became billing for 3 tickets, and login became order
for 1.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: the changed labels are counted by
the pair of what a label was and what it became. Everything outside the
marked region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def moved(before, now):
    """Your change goes here. As shipped: how many labels changed, by
    what the label was at the start."""
    counts = {}
    for old, new in zip(before, now, strict=True):
        if old != new:
            counts[old] = counts.get(old, 0) + 1
    return counts


'''
answer = '''# --- answer begins ---
def moved(before, now):
    """How many labels changed, by the pair of what the label was at the
    start and what it became."""
    counts = {}
    for old, new in zip(before, now, strict=True):
        if old != new:
            counts[(old, new)] = counts.get((old, new), 0) + 1
    return counts
# --- answer ends ---


'''
main = '''if __name__ == "__main__":
    got = moved(["refund", "refund"], ["billing", "order"])
    if len(got) != 2:
        print(f"NOT OK: a label that became two other labels makes two entries: 2; got {len(got)}")
        sys.exit(1)
    got = moved(["refund", "login"], ["refund", "order"])
    if len(got) != 1:
        print(f"NOT OK: a label that stayed is not counted: 1 entry; got {len(got)}")
        sys.exit(1)
    got = moved(["refund"], ["billing"])
    if got != {("refund", "billing"): 1}:
        print(f"NOT OK: the key is what the label was, and then what it became; got {got!r}")
        sys.exit(1)

    counts = moved(CANARY, TODAY)
    changed = sum(counts.values())
    print(f"{len(CANARY)} canary tickets, {changed} of them with another label than at the start\\n")
    print(f"{'was':<9}{'became':<9}tickets")
    for (old, new), count in sorted(counts.items(), key=lambda item: -item[1]):
        print(f"{old:<9}{new:<9}{count}")
    print("\\nOK")
'''
(pkg / 'starter.py').write_text(starter_doc + top + stub + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + answer + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Canary set lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every count against one made another way.
tests/test_measurements.py holds the measurement of what shipped on seeded
canary checks. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "notice-a-changed-teacher-with-a-canary-set"
version = "0.1.0"
description = "Label a small fixed set of tickets again before each part of a labeling run, and stop when too few labels are the same as at the start: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')
