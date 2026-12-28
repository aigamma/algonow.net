"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/train-on-halves-of-the-labels-before-buying-more/python/src/label_curve')
solution = (pkg / 'solution.py').read_text(encoding='utf-8')

def block(start, end):
    return solution[solution.index(start):solution.index(end)]

runs = block('# right answers on 1,000 gold tickets', 'LEAST = ')
helpers = block('def percent(right):', 'def gained_once(runs):')
gains = block('def gains(runs):', 'if __name__ == "__main__":')
assert 'GOLD = 1000' in runs and 'def mean(values):' in helpers and 'zip(sizes, sizes[1:])' in gains

top = 'import sys\n\n' + runs + '''LEAST = 2.0        # points that a doubling must gain to be worth its price


''' + helpers + gains
starter_doc = '''"""Practice: change one behavior of the worked example.

Looking back, how many labels would have been enough? A doubling that
gained less than the bar was not worth its price, so the size before the
first such doubling was enough. As the file is written, enough says that
every label was needed. Change it so that it returns the size before the
first doubling that gained less than the bar, and None when every
doubling gained at least the bar.

Expected: with a bar of 2.0 points, 1600 labels were enough.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: the size before the first doubling
that gained less than the bar, or None. Everything outside the marked
region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def enough(runs, least):
    """Your change goes here. As shipped: every label was needed, so the
    largest size."""
    return sorted(runs)[-1]


'''
answer = '''# --- answer begins ---
def enough(runs, least):
    """The size before the first doubling that gained less than `least`
    points: that many labels were enough. None when every doubling gained
    at least that."""
    for small, large, gain in gains(runs):
        if gain < least:
            return small
    return None
# --- answer ends ---


'''
main = '''if __name__ == "__main__":
    got = enough({100: [500], 200: [600], 400: [605]}, 1.0)
    if got != 200:
        print(f"NOT OK: from 200 to 400 the gain is half a point, so 200 were enough; got {got}")
        sys.exit(1)
    got = enough({100: [500], 200: [600], 400: [700]}, 1.0)
    if got is not None:
        print(f"NOT OK: every doubling gained 10 points, so None; got {got}")
        sys.exit(1)
    got = enough({100: [500], 200: [504], 400: [600], 800: [603]}, 1.0)
    if got != 100:
        print(f"NOT OK: two doublings gained too little, and the first one counts: 100; got {got}")
        sys.exit(1)
    got = enough({100: [500], 200: [510]}, 1.0)
    if got is not None:
        print(f"NOT OK: a doubling that gained exactly the bar was worth it, so None; got {got}")
        sys.exit(1)

    print(f"{'doubling':<16}gained")
    for small, large, gain in gains(RUNS):
        step = f"{small} to {large}"
        print(f"{step:<16}{gain:+.1f} points")
    print()
    for least in (LEAST, 1.0):
        size = enough(RUNS, least)
        if size is None:
            print(f"with a bar of {least} points, every doubling was worth its price")
        else:
            print(f"with a bar of {least} points, {size} labels were enough")
    print("\\nOK")
'''
(pkg / 'starter.py').write_text(starter_doc + top + stub + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + answer + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Label curve lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every gain against one made another way. tests/test_measurements.py trains a
small student in seeded worlds: the runs of the lesson are its real runs, and
the measurement says how far each way of reading the last doubling lies from
the truth. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "train-on-halves-of-the-labels-before-buying-more"
version = "0.1.0"
description = "Train a student on equal parts of the labels that are there, read the gain of each doubling from the mean of each size, and buy more only if the last doubling gained at least the bar: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')
