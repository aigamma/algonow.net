"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/start-every-trial-from-a-fresh-copy-of-the-weights/python/src/fresh_trials')

top = '''import sys

START = [[0.5, -0.5], [1.0]]      # the weights of two layers: a list of two lists


def trial(weights, rate):
    """A stand-in for training, in place: every number moves by the rate."""
    for layer in weights:
        for place in range(len(layer)):
            layer[place] -= rate


'''
starter_doc = '''"""Practice: change one behavior of the worked example.

The next model has two layers, so its weights are a list of two lists.
fresh is meant to give a trial its own copy of them. As the file is
written, it copies the outer list only: the two inner lists are still the
lists of the starting weights, and a trial that changes them changes the
start. Change fresh so that nothing in its copy is shared with the
starting weights.

Expected: after a trial on a fresh copy, the start is still [[0.5, -0.5], [1.0]]
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: a copy of a list of lists that shares
nothing with the list it was made from. Everything outside the marked
region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def fresh(start):
    """Your change goes here. As shipped: a copy of the outer list only."""
    return list(start)


'''
answer = '''# --- answer begins ---
def fresh(start):
    """A copy of the weights that shares nothing with them: a new outer
    list, and in it a new list for every layer."""
    mine = []
    for layer in start:
        mine.append(list(layer))
    return mine
# --- answer ends ---


'''
main = '''if __name__ == "__main__":
    start = [[0.5, -0.5], [1.0]]
    mine = fresh(start)
    if mine != start:
        print(f"NOT OK: a fresh copy has the numbers of the start; got {mine}")
        sys.exit(1)
    mine.append([9.0])
    if len(start) != 2:
        print(f"NOT OK: a layer added to the copy is not added to the start; the start now has "
              f"{len(start)} layers")
        sys.exit(1)
    mine = fresh(start)
    mine[0][0] = 9.0
    if start[0][0] != 0.5:
        print(f"NOT OK: a number changed in the first layer of the copy stays as it was in the "
              f"start; the start is now {start}")
        sys.exit(1)
    mine = fresh(start)
    mine[1][0] = 9.0
    if start[1][0] != 1.0:
        print(f"NOT OK: a number changed in the last layer of the copy stays as it was in the "
              f"start; the start is now {start}")
        sys.exit(1)

    weights = fresh(START)
    trial(weights, 0.1)
    print(f"after a trial on a fresh copy, the weights are {weights}")
    print(f"after a trial on a fresh copy, the start is still {START}")
    print("OK")
'''
(pkg / 'starter.py').write_text(starter_doc + top + stub + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + answer + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Fresh trials lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
the functions against ones made another way. tests/test_measurements.py runs
both sweeps on 200 seeded tasks. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "start-every-trial-from-a-fresh-copy-of-the-weights"
version = "0.1.0"
description = "A learning rate sweep in which every trial trains its own copy of the starting weights, where a second name for one list made every trial begin where the last had stopped: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')
