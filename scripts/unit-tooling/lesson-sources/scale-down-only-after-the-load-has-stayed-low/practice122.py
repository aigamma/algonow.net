"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/scale-down-only-after-the-load-has-stayed-low/python/src/steady_scale')
solution = (pkg / 'solution.py').read_text(encoding='utf-8')

def block(start, end):
    return solution[solution.index(start):solution.index(end)]

capacity = block('CAPACITY = 10 ', 'WARMUP = 2 ')
assert capacity.count('\n') == 1 and 'requests a minute that one replica answers' in capacity
assert 'def wanted(load, capacity):\n    """The replicas that a minute with so many requests needs."""\n    return math.ceil(load / capacity)\n' in solution

top = 'import math\nimport sys\n\n' + capacity + '\n# The requests of each minute of a night.\nNIGHT = [12, 6, 0, 0, 0, 7, 15]\n\n\n'
starter_doc = '''"""Practice: change one behavior of the worked example.

At night there are minutes without a single request. Then wanted returns
0, the plan falls to no replica at all, and the first request of the
morning waits while a replica loads its model. Change wanted so that it
never returns fewer than `least` replicas: 1 unless the caller says
otherwise, and a caller who passes 0 really means none. As the file is
written, `least` is not used.

Expected: replicas wanted with a floor of 1:  [2, 1, 1, 1, 1, 1, 2]
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: wanted never returns fewer than
`least` replicas. Everything outside the marked region is the practice
starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def wanted(load, capacity, least=1):
    """Your change goes here. As shipped: `least` is not used."""
    return math.ceil(load / capacity)


'''
answer = '''# --- answer begins ---
def wanted(load, capacity, least=1):
    """The replicas that a minute with so many requests needs, and never
    fewer than `least`."""
    return max(least, math.ceil(load / capacity))
# --- answer ends ---


'''
main = '''if __name__ == "__main__":
    got = wanted(0, CAPACITY)
    if got != 1:
        print(f"NOT OK: a minute without requests still keeps 1 replica; got {got}")
        sys.exit(1)
    got = wanted(25, CAPACITY)
    if got != 3:
        print(f"NOT OK: 25 requests a minute need 3 replicas, with a floor of 1 as without; "
              f"got {got}")
        sys.exit(1)
    got = wanted(5, CAPACITY, 2)
    if got != 2:
        print(f"NOT OK: with a floor of 2, a minute of 5 requests keeps 2 replicas; got {got}")
        sys.exit(1)
    got = wanted(0, CAPACITY, 0)
    if got != 0:
        print(f"NOT OK: a caller who passes a floor of 0 means none; got {got}")
        sys.exit(1)

    plain, kept = [], []
    for load in NIGHT:
        plain.append(math.ceil(load / CAPACITY))
        kept.append(wanted(load, CAPACITY))
    print(f"requests in each minute of a night: {NIGHT}")
    print(f"replicas wanted without a floor:    {plain}")
    print(f"replicas wanted with a floor of 1:  {kept}")
    print("OK")
'''
(pkg / 'starter.py').write_text(starter_doc + top + stub + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + answer + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Steady scale lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
the functions against ones made another way. tests/test_measurements.py plays
both plans against a seeded day of load. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "scale-down-only-after-the-load-has-stayed-low"
version = "0.1.0"
description = "An autoscaler that scales up at once and scales down only after the load has stayed low for a whole window: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')
