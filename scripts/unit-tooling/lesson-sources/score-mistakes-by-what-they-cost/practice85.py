"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/score-mistakes-by-what-they-cost/python/src/mistake_cost')
solution = (pkg / 'solution.py').read_text(encoding='utf-8')
head = solution[solution.index('QUEUES = ["outage", "billing", "question"]'):solution.index('TRUTH = ["outage"')]
assert head.endswith('    ("question", "billing"): 5,\n}\n\n'), repr(head[-80:])

top = '''import sys

'''
tickets = '''# What a model says about six tickets: for each queue, the chance that the
# ticket belongs there.
TICKETS = [
    {"outage": 0.90, "billing": 0.05, "question": 0.05},
    {"outage": 0.30, "billing": 0.10, "question": 0.60},
    {"outage": 0.01, "billing": 0.01, "question": 0.98},
    {"outage": 0.00, "billing": 0.40, "question": 0.60},
    {"outage": 0.10, "billing": 0.80, "question": 0.10},
    {"outage": 0.04, "billing": 0.06, "question": 0.90},
]


def decide(chances, cost):
    """The queue with the lowest expected cost. Of several that cost the
    same, the first in the order of QUEUES."""
    return min(QUEUES, key=lambda queue: expected_cost(chances, cost, queue))


def most_probable(chances):
    """The queue with the highest chance."""
    return max(QUEUES, key=lambda queue: chances[queue])


'''
starter_doc = '''"""Practice: change one behavior of the worked example.

The worked example uses the costs to compare two models after they have
decided. The costs can also decide. A model gives every queue a chance,
and the queue that is chosen should be the one whose mistakes are the
cheapest on average, which is not always the most probable one. In this
file decide chooses the queue with the lowest expected cost. As the file
is written, expected_cost takes every mistake to cost the same: it
returns the chance that the queue is wrong. So decide chooses the most
probable queue. Change expected_cost so that every possible mistake
counts with its own cost.

Hint: if the queue is chosen, and the ticket belongs to another queue,
the mistake costs cost[(true, queue)]. Add that up over the other
queues, each time multiplied by the chance of that true queue.

Expected: a ticket that is an outage with a chance of 0.3 goes to the
outage queue, and the six tickets cost 25.2 minutes on average in all,
where the most probable queues cost 34.7.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: the expected cost of a queue counts
every possible mistake with its own cost. Everything outside the marked
region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def expected_cost(chances, cost, queue):
    """Your change goes here. As shipped every mistake costs the same: the
    result is the chance that the queue is the wrong one."""
    return 1 - chances[queue]
'''
answer = '''# --- answer begins ---
def expected_cost(chances, cost, queue):
    """What it costs on average to choose `queue`: for every other queue
    that the ticket may belong to, the chance of that queue times the
    cost of the mistake."""
    total = 0.0
    for true in QUEUES:
        if true != queue:
            total += chances[true] * cost[(true, queue)]
    return total
# --- answer ends ---
'''
main = '''

if __name__ == "__main__":
    got = decide(TICKETS[1], COST)
    if got != "outage":
        print(f"NOT OK: an outage with a chance of 0.3 is the dear mistake, so the second ticket goes to the outage queue; got {got!r}")
        sys.exit(1)
    got = decide(TICKETS[2], COST)
    if got != "question":
        print(f"NOT OK: a ticket that is a question with a chance of 0.98 stays a question; got {got!r}")
        sys.exit(1)
    got = expected_cost(TICKETS[1], COST, "question")
    if abs(got - 19.0) > 0.000001:
        print(f"NOT OK: to file the second ticket as a question costs 0.3 times 60 and 0.1 times 10 minutes, which is 19.0; got {got!r}")
        sys.exit(1)

    print(f"{len(TICKETS)} tickets with a chance for each queue")
    print(f"\\n{'ticket':<8}{'outage':<8}{'billing':<9}{'question':<10}{'most probable':<24}lowest expected cost")
    plain = 0.0
    best = 0.0
    for number, chances in enumerate(TICKETS, start=1):
        likely = most_probable(chances)
        chosen = decide(chances, COST)
        plain += expected_cost(chances, COST, likely)
        best += expected_cost(chances, COST, chosen)
        one = f"{likely}, {expected_cost(chances, COST, likely):.1f} minutes"
        other = f"{chosen}, {expected_cost(chances, COST, chosen):.1f} minutes"
        print(f"{number:<8}{chances['outage']:<8.2f}{chances['billing']:<9.2f}{chances['question']:<10.2f}{one:<24}{other}")
    print(f"{'in all':<35}{f'{plain:.1f} minutes':<24}{best:.1f} minutes")
    print("\\nOK")
'''
(pkg / 'starter.py').write_text(starter_doc + top + head + tickets + stub + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + head + tickets + answer + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Mistake cost lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every table and every cost against ones made another way, from a full grid of
the queues. tests/test_measurements.py holds the seeded property checks and the
measurement of what shipped. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "score-mistakes-by-what-they-cost"
version = "0.1.0"
description = "Count every kind of mistake of a classifier, give each kind its cost, and compare models by what their mistakes cost: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')
