"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/ask-the-teacher-twice-for-a-floor-on-its-errors/python/src/ask_twice')

top = '''import sys

# twenty tickets, and the label that each of three askings of the teacher
# gave them
FIRST = [
    "billing", "billing", "billing", "access", "bug",
    "billing", "billing", "access", "bug", "billing",
    "billing", "access", "refund", "access", "billing",
    "billing", "access", "refund", "bug", "billing",
]
SECOND = [
    "billing", "billing", "billing", "access", "bug",
    "refund", "billing", "bug", "bug", "billing",
    "billing", "access", "refund", "access", "billing",
    "billing", "access", "billing", "bug", "billing",
]
THIRD = [
    "billing", "billing", "billing", "access", "access",
    "refund", "billing", "access", "bug", "billing",
    "billing", "access", "billing", "access", "billing",
    "billing", "access", "billing", "bug", "billing",
]


def differing(first, second):
    """How many tickets got two different labels."""
    count = 0
    for one, two in zip(first, second, strict=True):
        if one != two:
            count += 1
    return count


'''
starter_doc = '''"""Practice: change one behavior of the worked example.

The teacher was asked a third time about the same twenty tickets. As the
file is written, at_least_wrong looks at the first two askings and counts
the tickets whose two labels differ. Change it so that it counts for any
number of askings: of the labels that one ticket got, at most the most
frequent one is right, so all the others are wrong. zip(*askings) gives
the labels of one ticket at a time, and labels.count(label) says how
often one of them is there.

Expected: at least 5 of the 60 labels are wrong: 8.3% or more
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: the floor under the wrong labels for
any number of askings. Everything outside the marked region is the
practice starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def at_least_wrong(askings):
    """Your change goes here. As shipped: the tickets for which the
    first two askings differ."""
    return differing(askings[0], askings[1])


'''
answer = '''# --- answer begins ---
def at_least_wrong(askings):
    """Of the labels that one ticket got, at most the most frequent one
    is right. So all the others are wrong, whatever the right label is."""
    count = 0
    for labels in zip(*askings, strict=True):
        most = 0
        for label in labels:
            most = max(most, labels.count(label))
        count += len(labels) - most
    return count
# --- answer ends ---


'''
main = '''if __name__ == "__main__":
    askings = [list(FIRST), list(SECOND), list(THIRD)]
    labels = len(askings) * len(FIRST)
    count = at_least_wrong(askings)
    if count != 5:
        print(f"NOT OK: the function says that at least {count} of the {labels} labels are wrong; "
              "all labels of a ticket but the most frequent one are wrong, which makes 5")
        sys.exit(1)
    two = at_least_wrong([list(FIRST), list(SECOND)])
    if two != differing(FIRST, SECOND):
        print(f"NOT OK: for two askings the function says {two}, and {differing(FIRST, SECOND)} "
              "tickets differ; it has to count for any number of askings")
        sys.exit(1)
    apart = at_least_wrong([["billing"], ["refund"], ["bug"]])
    if apart != 2:
        print(f"NOT OK: a ticket with three different labels counts {apart}; "
              "at most one of the three is right, so two are wrong")
        sys.exit(1)
    halves = at_least_wrong([["billing"], ["billing"], ["refund"], ["refund"]])
    if halves != 2:
        print(f"NOT OK: a ticket with two labels twice each counts {halves}; "
              "at most one of the two labels is right, so two of the four are wrong")
        sys.exit(1)

    print(f"{len(FIRST)} tickets, each labeled {len(askings)} times by the teacher")
    print(f"at least {count} of the {labels} labels are wrong: {count / labels:.1%} or more")
    print(f"with the first two askings alone: at least {two} of {2 * len(FIRST)}, "
          f"{two / (2 * len(FIRST)):.1%} or more")
    print("OK")
'''
(pkg / 'starter.py').write_text(starter_doc + top + stub + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + answer + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Ask twice lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every function. tests/test_measurements.py asks a seeded teacher twice about
six thousand tickets with the same functions. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "ask-the-teacher-twice-for-a-floor-on-its-errors"
version = "0.1.0"
description = "A teacher model is asked twice about the same tickets, and the tickets whose two labels differ are read as a floor under its wrong labels and not as its accuracy: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')
