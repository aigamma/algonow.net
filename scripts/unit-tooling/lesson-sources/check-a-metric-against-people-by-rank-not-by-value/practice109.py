"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/check-a-metric-against-people-by-rank-not-by-value/python/src/rank_agreement')
solution = (pkg / 'solution.py').read_text(encoding='utf-8')

def block(start, end):
    return solution[solution.index(start):solution.index(end)]

data = block('# the score of the metric, 0 to 100', 'def mean(values):')
functions = block('def mean(values):', 'if __name__ == "__main__":')
assert 'def by_rank(xs, ys):' in functions and '"s12": (4, 3),' in data

top = 'import math\nimport sys\n\n' + data + functions
starter_doc = '''"""Practice: change one behavior of the worked example.

How much does a result hang on one summary? Leave each summary out in
turn, measure again, and look at the lowest result. As the file is
written, lowest measures once, with every summary in. Change it so that
it leaves out one summary after another, from both lists, and returns
the lowest result with the place of the summary that was left out. A
result of None, from a list that no longer varies, is passed over.

Expected: the correlation of the values falls from 0.82 to -0.10
without s12.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: each summary is left out in turn,
from both lists, and the lowest result is returned with its place.
Everything outside the marked region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def lowest(xs, ys, measure):
    """Your change goes here. As shipped: measured once, with every
    summary in, and no place."""
    return measure(xs, ys), None


'''
answer = '''# --- answer begins ---
def lowest(xs, ys, measure):
    """The lowest result of `measure` when one summary is left out of both
    lists, and the place of that summary. A result of None is passed
    over."""
    least = None
    where = None
    for place in range(len(xs)):
        result = measure(xs[:place] + xs[place + 1:], ys[:place] + ys[place + 1:])
        if result is not None and (least is None or result < least):
            least = result
            where = place
    return least, where
# --- answer ends ---


'''
main = '''if __name__ == "__main__":
    got = lowest([1, 2, 3, 4, 20], [3, 1, 4, 2, 20], correlation)
    if got[1] != 4 or round(got[0], 9) != 0.0:
        print(f"NOT OK: without the last pair no agreement is left: (0.0, 4); got {got}")
        sys.exit(1)
    got = lowest([20, 1, 2, 3, 4], [20, 3, 1, 4, 2], correlation)
    if got[1] != 0 or round(got[0], 9) != 0.0:
        print(f"NOT OK: every pair is left out in turn, not only the last: (0.0, 0); got {got}")
        sys.exit(1)
    try:
        got = lowest([1, 1, 1, 2], [1, 2, 3, 0], correlation)
    except TypeError:
        got = ("an error", None)
    if got[1] != 0 or got[0] == "an error":
        print(f"NOT OK: a result of None is passed over; the lowest is at place 0; got {got}")
        sys.exit(1)

    metric = []
    people = []
    for summary, (score, points) in SCORES.items():
        metric.append(score)
        people.append(points)
    names = list(SCORES)
    for name, measure in (("values", correlation), ("ranks", by_rank)):
        least, where = lowest(metric, people, measure)
        whole = measure(metric, people)
        print(f"the correlation of the {name}: {whole:.2f} with all {len(names)} summaries,",
              f"and {least:.2f} without {names[where]}")
    print("\\nOK")
'''
(pkg / 'starter.py').write_text(starter_doc + top + stub + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + answer + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Rank agreement lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every rank and every correlation against one made another way.
tests/test_measurements.py holds the measurement on seeded sets of summaries,
with and without a broken output among them. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "check-a-metric-against-people-by-rank-not-by-value"
version = "0.1.0"
description = "Compare an automatic metric with the ratings of people by the correlation of their ranks, with equal values sharing a rank, so that one output far out does not carry the result: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')
