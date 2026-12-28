"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/choose-a-threshold-on-one-set-report-on-another/python/src/threshold_choice')
solution = (pkg / 'solution.py').read_text(encoding='utf-8')
data = solution[solution.index("CANDIDATES = ["):solution.index("def right(tickets, threshold):")]
assert data.endswith('    (0.62, True), (0.61, True), (0.24, False), (0.47, True), (0.35, False), (0.44, False),\n]\n\n\n'), repr(data[-80:])

top = '''import sys

MISS = 5            # what an urgent ticket that is not flagged costs
ALARM = 1           # what a flagged ticket that is not urgent costs
'''
starter_doc = '''"""Practice: change one behavior of the worked example.

The two kinds of wrong decision do not cost the same. An urgent ticket
that is not flagged waits in the wrong line, which costs five times what a
false alarm costs. As this file is written, the worth of a threshold is the
number of its right decisions, so both kinds count alike. Change worth so
that it is minus the cost of the wrong decisions: MISS for each urgent
ticket that is not flagged, and ALARM for each flagged ticket that is not
urgent.

Hint: a right decision costs nothing. Add up the cost in a loop, and give
back minus the sum, so that the threshold with the highest worth is still
the best one.

Expected: on the first twelve tickets the best threshold is 0.4 and not
0.7, and on the other twelve it costs 2 where 0.7 costs 20.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: the worth of a threshold is minus the
cost of its wrong decisions. Everything outside the marked region is the
practice starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def worth(tickets, threshold):
    """Your change goes here. As shipped, the worth of a threshold is the
    number of its right decisions, so that a missed urgent ticket and a
    false alarm count the same."""
    count = 0
    for score, urgent in tickets:
        flagged = score >= threshold
        if flagged == urgent:
            count += 1
    return count
'''
answer = '''# --- answer begins ---
def worth(tickets, threshold):
    """Minus what the threshold costs on these tickets: MISS for an urgent
    ticket that is not flagged, and ALARM for a flagged one that is not
    urgent. A right decision costs nothing."""
    cost = 0
    for score, urgent in tickets:
        flagged = score >= threshold
        if urgent and not flagged:
            cost += MISS
        if flagged and not urgent:
            cost += ALARM
    return -cost
# --- answer ends ---
'''
main = '''

def best_threshold(tickets, candidates):
    """The candidate with the highest worth on these tickets; of two that
    are equally good, the one that was tried first."""
    best = None
    for threshold in candidates:
        if best is None or worth(tickets, threshold) > worth(tickets, best):
            best = threshold
    return best


if __name__ == "__main__":
    got = worth([(0.3, True)], 0.5)
    if got != -MISS:
        print(f"NOT OK: an urgent ticket that is not flagged costs {MISS}, so the worth is {-MISS}; got {got}")
        sys.exit(1)
    got = worth([(0.8, False)], 0.5)
    if got != -ALARM:
        print(f"NOT OK: a flagged ticket that is not urgent costs {ALARM}, so the worth is {-ALARM}; got {got}")
        sys.exit(1)
    got = worth([(0.8, True), (0.2, False)], 0.5)
    if got != 0:
        print(f"NOT OK: two right decisions cost nothing, so the worth is 0; got {got}")
        sys.exit(1)
    got = worth([(0.3, True), (0.8, False), (0.4, True)], 0.5)
    if got != -(2 * MISS + ALARM):
        print(f"NOT OK: the costs are added up: two misses and one false alarm are worth {-(2 * MISS + ALARM)}; got {got}")
        sys.exit(1)

    first = TICKETS[:SPLIT]
    other = TICKETS[SPLIT:]
    chosen = best_threshold(first, CANDIDATES)
    print(f"a miss costs {MISS}, and a false alarm costs {ALARM}")
    print(f"chosen on the first {len(first)} tickets: threshold {chosen}, which costs {-worth(first, chosen)} there")
    print(f"on the other {len(other)} tickets it costs {-worth(other, chosen)}, where the threshold 0.7 costs {-worth(other, 0.7)}")
    print("\\nOK")
'''
(pkg / 'starter.py').write_text(starter_doc + top + data + stub + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + data + answer + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Threshold choice lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every count against one found another way, from the four kinds of decision.
tests/test_measurements.py holds the seeded property checks and the
measurement of what shipped. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "choose-a-threshold-on-one-set-report-on-another"
version = "0.1.0"
description = "Choose a threshold on one part of the labeled tickets and report its accuracy on the part that the choice never saw: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')
