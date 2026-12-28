"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/send-a-request-to-the-less-busy-of-two-replicas/python/src/two_choices')

top = '''import random
import sys

# the report, written a moment ago: the requests that each replica holds
REPORT = {"r1": 2, "r2": 0, "r3": 3, "r4": 1}
BURST = 8        # the requests that come in before the next report
SEED = 7


def two_at_random(names, rng):
    """Two different replicas, picked at random. A replica that is alone
    is picked twice."""
    first = names[int(rng.random() * len(names))]
    others = []
    for name in names:
        if name != first:
            others.append(name)
    if not others:
        return first, first
    second = others[int(rng.random() * len(others))]
    return first, second


'''
starter_doc = '''"""Practice: change one behavior of the worked example.

A balancer knows one thing that the report does not: what it has sent
itself since the report was written. As the file is written, less_busy
looks at the report alone. Change it so that a replica counts for what
the report says plus what this balancer has sent it since. The first of
the two still wins a tie, and the comparison changes neither the report
nor the count of the sends.

Expected: after the burst: r1 4, r2 4, r3 4, r4 2; the busiest holds 4
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: a replica counts for what the report
says plus what this balancer has sent it since. Everything outside the
marked region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def less_busy(report, sent, first, second):
    """Your change goes here. As shipped: of two replicas, the one with
    fewer requests in the report, whatever was sent since. The first one
    wins a tie."""
    if report[second] < report[first]:
        return second
    return first


'''
answer = '''# --- answer begins ---
def less_busy(report, sent, first, second):
    """Of two replicas, the one that holds fewer requests by the report
    and by what this balancer has sent since. The first one wins a tie."""
    if report[second] + sent[second] < report[first] + sent[first]:
        return second
    return first
# --- answer ends ---


'''
main = '''def by_the_rule(report, burst, rng):
    """The two replicas drawn for each request of a burst, and the
    replica that each request is sent to. The balancer counts its sends."""
    names = sorted(report)
    sent = {}
    for name in names:
        sent[name] = 0
    drawn = []
    sends = []
    for count in range(burst):
        first, second = two_at_random(names, rng)
        target = less_busy(report, sent, first, second)
        sent[target] += 1
        drawn.append((first, second))
        sends.append(target)
    return drawn, sends


def loads(report, sends):
    """The requests that each replica holds once the sends are added to
    the report."""
    held = dict(report)
    for name in sends:
        held[name] += 1
    return held


def told(held):
    """A report, or the loads after a burst, as one line of text."""
    parts = []
    for name in sorted(held):
        parts.append(f"{name} {held[name]}")
    return ", ".join(parts)


if __name__ == "__main__":
    if less_busy({"r1": 1, "r2": 0}, {"r1": 0, "r2": 2}, "r1", "r2") != "r1":
        print("NOT OK: the report gives r2 no request, and this balancer has sent it 2 since; "
              "with them r2 holds 2, more than the 1 of r1")
        sys.exit(1)
    report = {"r1": 1, "r2": 0}
    sent = {"r1": 0, "r2": 2}
    less_busy(report, sent, "r1", "r2")
    if report != {"r1": 1, "r2": 0} or sent != {"r1": 0, "r2": 2}:
        print("NOT OK: the comparison changed the report or the count of the sends")
        sys.exit(1)
    if less_busy({"r1": 3, "r2": 0}, {"r1": 0, "r2": 1}, "r1", "r2") != "r2":
        print("NOT OK: r1 holds 3 by the report, and r2 holds 1 with what was sent; "
              "the report still counts")
        sys.exit(1)
    if less_busy({"r1": 1, "r2": 0}, {"r1": 0, "r2": 1}, "r2", "r1") != "r2":
        print("NOT OK: with what was sent both hold 1; the first of the two wins a tie")
        sys.exit(1)

    drawn, sends = by_the_rule(REPORT, BURST, random.Random(SEED))
    for place in range(BURST):
        first, second = drawn[place]
        print(f"request {place + 1}: {first} or {second}, to {sends[place]}")
    held = loads(REPORT, sends)
    print(f"after the burst: {told(held)}; the busiest holds {max(held.values())}")
    print("OK")
'''
(pkg / 'starter.py').write_text(starter_doc + top + stub + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + answer + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Two choices lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every function. tests/test_measurements.py runs seeded replicas for thousands
of ticks with the same functions. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "send-a-request-to-the-less-busy-of-two-replicas"
version = "0.1.0"
description = "For each request two replicas are picked at random and the request goes to the one that an old report of the loads calls the less busy, in place of the least busy of all: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')
