"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/ask-the-teacher-with-the-options-in-every-order/python/src/option_order')
solution = (pkg / 'solution.py').read_text(encoding='utf-8')

def block(start, end):
    return solution[solution.index(start):solution.index(end)]

labels = block('LABELS = ["billing", "access", "bug", "other"]', 'FIRST = 0.8 ')
tickets = block('# Tickets: a name, the gold label,', 'def softmax(scores):')
soft = block('def softmax(scores):', 'def teacher(leans, order):')
assert labels.count('\n') == 1 and tickets.rstrip().endswith(']') and 'return shares' in soft

top = 'import math\nimport sys\n\n' + labels + '\n' + tickets + soft + '''def teacher(leans, order, first):
    """A stand-in for the teacher model: a share for each place of the
    given order. It adds `first` to the score of whatever stands first."""
    scores = []
    for place, label in enumerate(order):
        score = leans[LABELS.index(label)]
        if place == 0:
            score += first
        scores.append(score)
    return softmax(scores)


'''
starter_doc = '''"""Practice: change one behavior of the worked example.

Four asks for a ticket cost four times as much as one. So before the rule
is paid for, it is worth knowing whether the teacher leans to a place at
all. place_shares is meant to measure that: the mean share that each
place gets, from the first place to the last. As the file is written, it
asks every ticket once, in the fixed order. Then the places are mixed up
with the labels: a set with many billing tickets makes the first place
look favored when it is not. Change place_shares so that it asks every
ticket in every rotation of the labels. Each label then stands at each
place once, and what is left is the lean to a place.

Expected: shares by place, first to last: 0.40, 0.20, 0.20, 0.20
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: the mean share of each place, over
every ticket in every rotation of the labels. Everything outside the
marked region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def place_shares(tickets, first):
    """Your change goes here. As shipped: every ticket is asked once, in
    the fixed order."""
    totals = [0.0] * len(LABELS)
    for name, gold, leans in tickets:
        shares = teacher(leans, LABELS, first)
        for place in range(len(LABELS)):
            totals[place] += shares[place]
    means = []
    for total in totals:
        means.append(total / len(tickets))
    return means


'''
answer = '''# --- answer begins ---
def place_shares(tickets, first):
    """The mean share of each place, first to last, when every ticket is
    asked in every rotation of the labels."""
    totals = [0.0] * len(LABELS)
    for name, gold, leans in tickets:
        for shift in range(len(LABELS)):
            order = LABELS[shift:] + LABELS[:shift]
            shares = teacher(leans, order, first)
            for place in range(len(LABELS)):
                totals[place] += shares[place]
    means = []
    for total in totals:
        means.append(total / (len(tickets) * len(LABELS)))
    return means
# --- answer ends ---


'''
main = '''def shown(shares):
    """Shares with two decimals, for a line of output."""
    parts = []
    for share in shares:
        parts.append(f"{share:.2f}")
    return ", ".join(parts)


if __name__ == "__main__":
    got = place_shares(TICKETS, 0.8)
    if abs(sum(got) - 1) > 1e-9:
        print(f"NOT OK: the shares of the places add up to 1; got {shown(got)}")
        sys.exit(1)
    got = place_shares(TICKETS, 0.0)
    if max(got) - min(got) > 1e-9:
        print(f"NOT OK: a teacher that favors no place gives every place 0.25; got {shown(got)}")
        sys.exit(1)

    print(f"shares by place, first to last: {shown(place_shares(TICKETS, 0.8))}")
    print(f"a teacher that favors no place: {shown(place_shares(TICKETS, 0.0))}")
    print("OK")
'''
(pkg / 'starter.py').write_text(starter_doc + top + stub + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + answer + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Option order lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
the functions against ones made another way. tests/test_measurements.py asks a
seeded teacher about 2,000 seeded tickets. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "ask-the-teacher-with-the-options-in-every-order"
version = "0.1.0"
description = "Soft labels from a teacher that is asked once for every rotation of its options, so that what a place adds is shared by all labels: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')
