"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/break-a-near-tie-in-match-by-the-newer-page/python/src/near_tie')
solution = (pkg / 'solution.py').read_text(encoding='utf-8')
assert '        if near and chunk[1] > pick[1]:\n' in solution and 'RIGHT = {' in solution

def block(start, end):
    return solution[solution.index(start):solution.index(end)]

right = block('# the page that holds the answer of today', 'def match_of(chunk):')
assert right.count('    "how do i invite a teammate": "guide teams",\n}\n') == 1
right = right.replace('    "how do i invite a teammate": "guide teams",\n}\n', '    "how do i invite a teammate": "guide teams",\n    "how do i change my email": "guide accounts",\n}\n')
top = '''import sys
from datetime import date

MARGIN = 0.05        # matches this close to the best one are near ties

# for each chunk: the page, the day it was published, the day of its last
# review (None if it was never reviewed), and its match
FOUND = {
    "how many rows can i export": [
        ("note 2024-03", date(2024, 3, 4), None, 0.82),
        ("note 2026-09", date(2026, 9, 14), None, 0.79),
        ("guide exports", date(2023, 6, 20), date(2025, 2, 10), 0.61),
    ],
    "which plans have single sign-on": [
        ("note 2025-01", date(2025, 1, 20), None, 0.80),
        ("note 2026-06", date(2026, 6, 2), None, 0.78),
        ("note 2026-11", date(2026, 11, 20), None, 0.48),
    ],
    "how do i reset my password": [
        ("guide passwords", date(2022, 2, 8), date(2026, 5, 11), 0.88),
        ("note 2026-10", date(2026, 10, 5), None, 0.64),
        ("note 2025-04", date(2025, 4, 11), None, 0.59),
    ],
    "how do i invite a teammate": [
        ("guide teams", date(2023, 9, 12), date(2026, 10, 20), 0.81),
        ("note 2026-08", date(2026, 8, 3), None, 0.78),
        ("note 2024-11", date(2024, 11, 18), None, 0.52),
    ],
    "how do i change my email": [
        ("guide accounts", date(2021, 5, 17), None, 0.74),      # never reviewed
        ("note 2026-07", date(2026, 7, 6), None, 0.72),         # a new account page
        ("note 2025-09", date(2025, 9, 1), None, 0.41),
    ],
}
''' + right + '''def match_of(chunk):
    page, published, reviewed, match = chunk
    return match


'''
rest = '''def next_one(left, margin):
    """Of the chunks that are left, the one that comes next: those within
    `margin` of the best match are near ties, and the newest of them is
    taken, by the day that counts. Of two that are as new, the better
    match."""
    ordered = sorted(left, key=match_of, reverse=True)
    best = ordered[0]
    pick = best
    for chunk in ordered[1:]:
        near = round(match_of(best) - match_of(chunk), 9) <= margin
        if near and counted(chunk) > counted(pick):
            pick = chunk
    return pick


def ranked(found, margin):
    """The chunks in the order of the rule."""
    left = list(found)
    out = []
    while left:
        pick = next_one(left, margin)
        out.append(pick)
        left.remove(pick)
    return out


'''
starter_doc = '''"""Practice: change one behavior of the worked example.

The rule put a release note about a new invitation email ahead of the
guide that says how to invite a teammate: the two match about equally,
and the guide is from 2023. But the guide was reviewed in October 2026,
after the note came out, and found to be right. As the file is written,
the day that counts for a page is the day it was published. Change
counted so that a review counts: it returns the day of the last review,
if the page has one and it is later than the day it was published. The
file has one question more than the worked example: its guide was never
reviewed, so the change cannot help it.

Expected: the right page comes first for 4 of 5 questions.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: the day that counts for a page is
the day of its last review, if it has one that is later than the day it
was published. Everything outside the marked region is the practice
starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def counted(chunk):
    """Your change goes here. As shipped: the day that counts for a page
    is the day it was published."""
    page, published, reviewed, match = chunk
    return published


'''
answer = '''# --- answer begins ---
def counted(chunk):
    """The day that counts for a page: the day of its last review, if it
    has one and it is later than the day it was published."""
    page, published, reviewed, match = chunk
    if reviewed is not None and reviewed > published:
        return reviewed
    return published
# --- answer ends ---


'''
main = '''if __name__ == "__main__":
    got = counted(("guide", date(2023, 9, 12), date(2026, 10, 20), 0.81))
    if got != date(2026, 10, 20):
        print(f"NOT OK: a page that was reviewed counts from its review, 2026-10-20; got {got}")
        sys.exit(1)
    try:
        got = counted(("note", date(2026, 8, 3), None, 0.78))
    except TypeError:
        got = "an error"
    if got != date(2026, 8, 3):
        print(f"NOT OK: a page that was never reviewed counts from 2026-08-03; got {got}")
        sys.exit(1)
    got = counted(("page", date(2026, 3, 1), date(2025, 1, 1), 0.5))
    if got != date(2026, 3, 1):
        print(f"NOT OK: a review from before the page was published does not count; got {got}")
        sys.exit(1)

    right = 0
    for question, found in FOUND.items():
        first = ranked(found, MARGIN)[0]
        print(f"{question:<34}{first[0]:<17}counted from {counted(first).isoformat()}")
        right += first[0] == RIGHT[question]
    print(f"\\nthe right page comes first for {right} of {len(FOUND)} questions")
    print("\\nOK")
'''
(pkg / 'starter.py').write_text(starter_doc + top + stub + rest + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + answer + rest + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Near tie lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every ranking against one made another way. tests/test_measurements.py holds
the measurement on seeded questions, with a weight that halves with age and
other rivals beside the rule. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "break-a-near-tie-in-match-by-the-newer-page"
version = "0.1.0"
description = "Rank retrieved chunks by match, and among chunks that match within a small margin of the best put the newest page first: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')
