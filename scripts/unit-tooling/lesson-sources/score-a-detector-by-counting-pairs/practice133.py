"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/score-a-detector-by-counting-pairs/python/src/count_pairs')

top = '''import sys

# name, queue, urgent or not, score
TICKETS = [
    ("t01", "billing", True, 0.80), ("t02", "billing", True, 0.70),
    ("t03", "billing", True, 0.90), ("t04", "billing", False, 0.85),
    ("t05", "billing", False, 0.75), ("t06", "support", True, 0.30),
    ("t07", "support", False, 0.35), ("t08", "support", False, 0.25),
    ("t09", "support", False, 0.20), ("t10", "support", False, 0.15),
    ("t11", "support", False, 0.10), ("t12", "support", False, 0.05),
]


'''
starter_doc = '''"""Practice: change one behavior of the worked example.

Orbit's tickets come in two queues, and each queue has its own list,
which is worked from the top. So a score is only ever compared with the
scores of the same queue. As the file is written, ordered counts every
pair of an urgent ticket and one that is not, also when the two are in
different queues. The tickets of the billing queue score higher as a
group, and more of them are urgent. So the pairs across the queues are
nearly all in the right order, and they say nothing about either list.
Change ordered so that it counts only pairs of two tickets from the same
queue.

Expected: within a queue: 8.0 of 12 pairs in the right order, 0.67
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: only pairs of two tickets from the
same queue are counted. Everything outside the marked region is the
practice starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def ordered(tickets):
    """Your change goes here. As shipped: every pair of an urgent ticket
    and one that is not, whatever their queues. The pairs in the right
    order, a tie as half, and the number of pairs."""
    high, low = [], []
    for name, queue, urgent, score in tickets:
        if urgent:
            high.append((queue, score))
        else:
            low.append((queue, score))
    wins, count = 0.0, 0
    for queue, one in high:
        for other_queue, other in low:
            count += 1
            if one > other:
                wins += 1.0
            elif one == other:
                wins += 0.5
    return wins, count


'''
answer = '''# --- answer begins ---
def ordered(tickets):
    """Of the pairs of an urgent ticket and one that is not from the same
    queue, how many have the urgent one higher. A tie counts as half.
    The count, and the number of pairs."""
    high, low = [], []
    for name, queue, urgent, score in tickets:
        if urgent:
            high.append((queue, score))
        else:
            low.append((queue, score))
    wins, count = 0.0, 0
    for queue, one in high:
        for other_queue, other in low:
            if queue != other_queue:
                continue
            count += 1
            if one > other:
                wins += 1.0
            elif one == other:
                wins += 0.5
    return wins, count
# --- answer ends ---


'''
main = '''if __name__ == "__main__":
    got = ordered(TICKETS)
    if got != (8.0, 12):
        print(f"NOT OK: only pairs inside a queue count; got {got[0]} of {got[1]} pairs")
        sys.exit(1)
    got = ordered([("a", "x", True, 0.5), ("b", "x", False, 0.5), ("c", "y", False, 0.5)])
    if got != (0.5, 1):
        print(f"NOT OK: a tie inside a queue is half a pair; got {got[0]} of {got[1]} pairs")
        sys.exit(1)

    one_queue = []
    for name, queue, urgent, score in TICKETS:
        one_queue.append((name, "all", urgent, score))
    wins, count = ordered(one_queue)
    print(f"every pair: {wins} of {count} in the right order, {wins / count:.2f}")
    wins, count = ordered(TICKETS)
    print(f"within a queue: {wins} of {count} pairs in the right order, {wins / count:.2f}")
    print("OK")
'''
(pkg / 'starter.py').write_text(starter_doc + top + stub + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + answer + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Count pairs lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every function. tests/test_measurements.py runs the same functions on 2,000
seeded tickets with the scores of two seeded detectors. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "score-a-detector-by-counting-pairs"
version = "0.1.0"
description = "Every pair of an urgent ticket and one that is not, counted when the urgent one has the higher score: the AUC of a detector, beside what one threshold gets right: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')
