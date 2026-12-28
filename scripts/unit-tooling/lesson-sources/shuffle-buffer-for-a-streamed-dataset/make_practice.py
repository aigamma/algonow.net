import pathlib
pkg = pathlib.Path('scenarios/shuffle-buffer-for-a-streamed-dataset/python/src/shuffle_buffer')
solution = (pkg / 'solution.py').read_text(encoding='utf-8')
settings = solution[solution.index("# Three files, as the export wrote them."):solution.index("def in_order(")]
functions = solution[solution.index("def shuffled("):solution.index('if __name__ == "__main__":')]
assert settings.endswith("SEED = 0\n\n\n") and functions.endswith("\n\n\n")

starter_doc = '''"""Practice: change one behavior of the worked example.

A buffer can only mix the tickets that are in it, and the files hold one
label each. So do what the loaders of large datasets do as well: read the
files in turn. Write interleaved: it hands out the first ticket of every
file, then the second of every file, and so on, until every file is used up.

Hint: count a place from 0. For every file that is longer than the place,
yield its ticket at that place, and remember that you took one. Go on while
you took one. Do not change the files.

Expected: the tickets come as b1 o1 r1 b2 o2 r2 and so on, and through the
same buffer of 4 every batch holds all three labels.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import random
import sys

'''
answer_doc = '''"""Answer to the practice variation: interleaved reads the files in turn.
Everything outside the marked region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
import random
import sys

'''
stub = '''def interleaved(files):
    """Your change goes here. As shipped it reads the files one after
    another."""
    for file in files:
        for ticket in file:
            yield ticket
'''
answer = '''# --- answer begins ---
def interleaved(files):
    """Hand out the first ticket of every file, then the second of every
    file, and so on, until every file is used up."""
    place = 0
    took = True
    while took:
        took = False
        for file in files:
            if place < len(file):
                yield file[place]
                took = True
        place += 1
# --- answer ends ---
'''
main = '''if __name__ == "__main__":
    before = [list(file) for file in FILES]
    turn = list(interleaved(FILES))
    if turn[:3] != ["b1", "o1", "r1"]:
        print(f"NOT OK: the first three tickets come from the three files, b1 o1 r1; got {' '.join(turn[:3])}")
        print("Take the ticket at place 0 from every file, then the ticket at place 1 from every file, and so on.")
        sys.exit(1)
    uneven = list(interleaved([["a1", "a2", "a3"], ["b1"], ["c1", "c2"]]))
    if uneven != ["a1", "b1", "c1", "a2", "c2", "a3"]:
        print(f"NOT OK: a file that is used up is passed over and the others go on, a1 b1 c1 a2 c2 a3; got {' '.join(uneven)}")
        sys.exit(1)
    if FILES != before:
        print("NOT OK: the files have to be left as they were; this version changed them")
        sys.exit(1)

    mixed = list(shuffled(interleaved(FILES), BUFFER, random.Random(SEED)))
    print(f"the files read in turn: {' '.join(turn)}")
    print(f"in turn, and through a buffer of {BUFFER}:")
    for number, batch in enumerate(batches(mixed, BATCH), start=1):
        print(f"  batch {number}: {' '.join(batch)}   labels: {' '.join(sorted(labels_of(batch)))}")
    total = len(turn) // BATCH
    print(f"batches with one label only: {single_label_batches(mixed, BATCH)} of {total}")
    print("\\nOK")
'''
(pkg / 'starter.py').write_text(starter_doc + settings + functions + stub + "\n\n" + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + settings + functions + answer + "\n\n" + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Shuffle buffer lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
the buffer against one written another way, fed with the same random draws.
tests/test_measurements.py holds the seeded property checks and the
measurement of what shipped. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parents[1] / 'pyproject.toml').write_text('''[project]
name = "shuffle-buffer-for-a-streamed-dataset"
version = "0.1.0"
description = "Mix a stream with a buffer that holds a few items and hands out one of them at random: a worked Python example with generators, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('practice files written')
