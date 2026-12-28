"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/match-batched-teacher-answers-by-id/python/src/by_id')
solution = (pkg / 'solution.py').read_text(encoding='utf-8')

def block(start, end):
    return solution[solution.index(start):solution.index(end)]

batches = block('def batches(items, size):', 'def prompt(batch):')
read = block('def read(batch, lines):', 'def by_the_rule(tickets):')
rule = block('def by_the_rule(tickets):', 'def wrong(labels):').replace('teacher(batch, counts["calls"], True)', 'teacher(batch, counts["calls"])')
wrong = block('def wrong(labels):', 'if __name__ == "__main__":')
assert 'teacher(batch, counts["calls"])' in rule and ', True)' not in rule and read.rstrip().endswith('return found, strays') and wrong.rstrip().endswith('return count')
body = read[read.index('    names = []'):]

top = '''import sys

LABELS = ["billing", "login", "refund", "other"]
SIZE = 4          # tickets in one call
ROUNDS = 3        # a ticket is asked at most this many times

TICKETS = [
    ("t01", "I was charged twice this month"), ("t02", "The reset link does not arrive"),
    ("t03", "Please send my money back"), ("t04", "Where can I change the team name"),
    ("t05", "My card was declined at checkout"), ("t06", "I cannot sign in on my phone"),
    ("t07", "The invoice shows the wrong plan"), ("t08", "I want a refund for last year"),
]
# What the stand-in teacher says about each ticket when it is asked alone.
SAYS = {"t01": "billing", "t02": "login", "t03": "refund", "t04": "other",
        "t05": "billing", "t06": "login", "t07": "billing", "t08": "refund"}
TWICE = {0: ("t03", "billing")}      # in call 0 it first writes billing for t03, and then refund


''' + batches + '''def teacher(batch, call):
    """The stand-in teacher: its reply to one call, as lines with ids."""
    lines = []
    for name, text in batch:
        if call in TWICE and TWICE[call][0] == name:
            lines.append(f"{name}: {TWICE[call][1]}")
        lines.append(f"{name}: {SAYS[name]}")
    return lines


'''
starter_doc = '''"""Practice: change one behavior of the worked example.

Sometimes the teacher writes a ticket twice in one reply, with two
different labels: it says one thing and then corrects itself, or the
other way round. As the file is written, read takes the first of the two
lines. Nothing says which of them the teacher would stand by. Change
read so that an id with two different labels in one reply gets no label
from that reply. The ticket is then asked again, like one that is
missing.

Expected: t03 was asked again, and has the label refund
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: an id with two different labels in
one reply gets no label from that reply, and the ticket is asked again.
Everything outside the marked region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def read(batch, lines):
    """Your change goes here. As shipped: the labels of one reply, by id;
    of two lines with the same id the first one counts."""
''' + body.rstrip('\n') + '''


'''
answer = '''# --- answer begins ---
def read(batch, lines):
    """The labels of one reply, by id. An id that comes with two different
    labels gets none: nothing says which one the teacher would stand by."""
    names = []
    for name, text in batch:
        names.append(name)
    found, strays, dropped = {}, 0, []
    for line in lines:
        name, colon, label = line.partition(": ")
        if name not in names or label not in LABELS or name in dropped:
            strays += 1
        elif name not in found:
            found[name] = label
        elif found[name] != label:
            del found[name]
            dropped.append(name)
            strays += 2
        else:
            strays += 1
    return found, strays
# --- answer ends ---


'''
main = '''if __name__ == "__main__":
    batch = TICKETS[:SIZE]
    found, strays = read(batch, ["t01: billing", "t02: login", "t02: refund", "t04: other"])
    if found != {"t01": "billing", "t04": "other"}:
        print(f"NOT OK: an id with two different labels gets none; got {found}")
        sys.exit(1)
    found, strays = read(batch, ["t02: login", "t02: refund", "t02: login", "t03: refund"])
    if found != {"t03": "refund"}:
        print(f"NOT OK: a third line does not bring the label back; got {found}")
        sys.exit(1)

    labels, counts, waiting = by_the_rule(TICKETS)
    print(f"{len(labels)} of {len(TICKETS)} tickets have a label, "
          f"and {wrong(labels)} are not what the teacher said")
    print(f"t03 was asked again, and has the label {labels['t03']}")
    print(f"{counts['calls']} calls, {counts['asked'] - len(TICKETS)} ticket asked again")
    print("OK")
'''
(pkg / 'starter.py').write_text(starter_doc + top + stub + rule + wrong + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + answer + rule + wrong + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""By id lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every function. tests/test_measurements.py runs the same functions on 2,000
seeded tickets and a teacher that makes seeded faults. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "match-batched-teacher-answers-by-id"
version = "0.1.0"
description = "Several tickets in one call to a teacher, an id on every line of the reply, and labels that are taken by id and never by position: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')
