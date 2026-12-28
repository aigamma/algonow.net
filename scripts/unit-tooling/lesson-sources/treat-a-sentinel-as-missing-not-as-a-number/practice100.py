"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/treat-a-sentinel-as-missing-not-as-a-number/python/src/sentinel_missing')
solution = (pkg / 'solution.py').read_text(encoding='utf-8')
def between(start, end):
    return solution[solution.index(start):solution.index(end)]
mean_of = between('def mean_of(ratings):', 'def kept(mean):')
kept = between('def kept(mean):', 'if __name__ == "__main__":')
assert 'rating = clean(value)' in mean_of and 'mean is not None and mean >= KEEP' in kept

top = '''import sys

RATINGS = {
    "refund steps": [5, 0, 4, -1, 5],
    "change the plan": [4, 0, 0, 5, -1],
    "reset a password": [5, 4, 5, 4, 5],
    "export the data": [2, 1, 0, 3, 2],
}
SENTINELS = {-1, 0}     # no rating, as the web app writes it and as the mobile app writes it
KEEP = 4.0              # an answer is kept from this mean on


'''
starter_doc = '''"""Practice: change one behavior of the worked example.

A second source writes its sentinel in another way: the web app writes
-1 where a user gave no rating, and the mobile app writes 0. As the
file is written, clean knows -1 only, as the worked example does, so a
0 from the mobile app counts as a rating of zero stars. Change clean so
that every value in SENTINELS becomes None.

Hint: value in SENTINELS is true when the value is one of the values of
the set.

Expected: 3 of 4 answers kept.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: every value of the set of sentinels
becomes None. Everything outside the marked region is the practice
starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def clean(value):
    """Your change goes here. As shipped: a rating as it is, and None
    where the export wrote -1."""
    if value == -1:
        return None
    return value


'''
answer = '''# --- answer begins ---
def clean(value):
    """A rating as it is, and None where the export wrote one of the
    sentinels."""
    if value in SENTINELS:
        return None
    return value
# --- answer ends ---


'''
main = '''if __name__ == "__main__":
    got = clean(0)
    if got is not None:
        print(f"NOT OK: a 0 from the mobile app is no rating: None; got {got!r}")
        sys.exit(1)
    got = clean(-1)
    if got is not None:
        print(f"NOT OK: a -1 from the web app is still no rating: None; got {got!r}")
        sys.exit(1)
    got = clean(1)
    if got != 1:
        print(f"NOT OK: one star is a rating, and it stays: 1; got {got!r}")
        sys.exit(1)

    print(f"{len(RATINGS)} answers; -1 and 0 stand for no rating;",
          f"an answer is kept from a mean of {KEEP}\\n")
    print(f"{'answer':<19}{'exported':<20}by the rule")
    count_kept = 0
    for answer, ratings in RATINGS.items():
        mean, count = mean_of(ratings)
        ruled = "no rating" if mean is None else f"{mean:.2f} from {count}"
        print(f"{answer:<19}{str(ratings):<20}{ruled:<13}{'keep' if kept(mean) else 'drop'}")
        count_kept += kept(mean)
    print(f"\\n{count_kept} of {len(RATINGS)} answers kept")
    print("\\nOK")
'''
(pkg / 'starter.py').write_text(starter_doc + top + stub + mean_of + kept + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + answer + mean_of + kept + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Sentinel missing lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every mean against one made another way.
tests/test_measurements.py holds the measurement of what shipped on seeded
ratings. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "treat-a-sentinel-as-missing-not-as-a-number"
version = "0.1.0"
description = "Turn the value that an export writes for no rating into None before a mean is taken, and count what is present: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')
