"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/label-an-example-only-after-its-window-has-closed/python/src/label_window')
solution = (pkg / 'solution.py').read_text(encoding='utf-8')

def block(start, end):
    return solution[solution.index(start):solution.index(end)]

data = block('# A ticket: its name, the day it was opened', '# What the next month brought')
first = block('def days_between(first, second):', 'def as_shipped(escalated):')
second = block('def label(opened, escalated, today, window):', 'def text_of(answer):')
assert 'WINDOW = 14' in data and 'TODAY = ' in data and 'raise ValueError' in second

top = 'import sys\nfrom datetime import date, timedelta\n\n' + data + '\n' + first + second
starter_doc = '''"""Practice: change one behavior of the worked example.

Three tickets wait for their label. From which day on can each of them
be labeled? Change ready_on so that it returns the first day on which the
window of a ticket has closed, as text: the day the ticket was opened plus
the days of the window. timedelta is imported for this. As the file is
written, ready_on returns the day the ticket was opened.

Expected: t6 can be labeled from 2026-04-03.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: the first day on which the window of
a ticket has closed, as text. Everything outside the marked region is the
practice starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def ready_on(opened, window):
    """Your change goes here. As shipped: the day the ticket was opened is
    returned, as if its window had closed at once."""
    return opened


'''
answer = '''# --- answer begins ---
def ready_on(opened, window):
    """The first day on which the window of a ticket has closed, as text:
    the day it was opened plus `window` days."""
    day = date.fromisoformat(opened) + timedelta(days=window)
    return day.isoformat()
# --- answer ends ---


'''
main = '''if __name__ == "__main__":
    got = ready_on("2026-03-02", 14)
    if got != "2026-03-16":
        print(f"NOT OK: a ticket opened on 2026-03-02 is ready on '2026-03-16'; got {got!r}")
        sys.exit(1)
    got = ready_on("2026-03-20", 14)
    if got != "2026-04-03":
        print(f"NOT OK: over the end of a month: ready on '2026-04-03'; got {got!r}")
        sys.exit(1)
    got = ready_on("2028-02-20", 14)
    if got != "2028-03-05":
        print(f"NOT OK: 2028 has a February 29: ready on '2028-03-05'; got {got!r}")
        sys.exit(1)
    got = ready_on("2026-03-02", 30)
    if got != "2026-04-01":
        print(f"NOT OK: with a window of 30 days: ready on '2026-04-01'; got {got!r}")
        sys.exit(1)

    print(f"a window of {WINDOW} days, and a snapshot on {TODAY}\\n")
    for name, opened, escalated in TICKETS:
        if label(opened, escalated, TODAY, WINDOW) is None:
            print(f"{name} opened {opened}: it can be labeled from {ready_on(opened, WINDOW)}")
    print("\\nOK")
'''
(pkg / 'starter.py').write_text(starter_doc + top + stub + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + answer + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Label window lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
the label against one made another way. tests/test_measurements.py measures
what shipped, the rule, and two other ways on a seeded history of tickets.
Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "label-an-example-only-after-its-window-has-closed"
version = "0.1.0"
description = "Give every example the same window to earn its label, and no label while the window is open: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')
