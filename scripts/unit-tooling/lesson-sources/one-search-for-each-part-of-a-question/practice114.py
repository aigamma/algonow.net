"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/one-search-for-each-part-of-a-question/python/src/question_parts')
solution = (pkg / 'solution.py').read_text(encoding='utf-8')

def block(start, end):
    return solution[solution.index(start):solution.index(end)]

chunks = block('CHUNKS = {', 'def words(text):')
functions = block('def words(text):', 'def as_shipped(question, chunks, k):')
turns = block('def take_turns(lists, k):', 'def by_parts(parts, chunks, k):')
assert 'def names_of(found):' in functions and 'moved = True' in turns

data = '''PARTS = ["How long is the refund window for annual plans", "what is the office dog called"]
ROOM = 3          # how many chunks go to the model
LEAST = 0.35      # the floor: a chunk that matches less is not shown to the model

''' + chunks
top = 'import math\nimport sys\n\n' + data
starter_doc = '''"""Practice: change one behavior of the worked example.

The handbook says nothing about the second part of this question, and the
search still finds three chunks for it: the ones that share a word or two.
They take turns like any others, and one of them goes to the model. Change
above so that it keeps only the pairs whose match is at least the floor,
in their order. As the file is written, above keeps every pair.

Expected: taken in turns: refunds-1, refunds-2
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: only the pairs whose match is at
least the floor take turns. Everything outside the marked region is the
practice starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def above(found, least):
    """Your change goes here. As shipped: every pair is kept."""
    return found


'''
answer = '''# --- answer begins ---
def above(found, least):
    """The (name, match) pairs whose match is at least `least`, in their
    order, in a new list."""
    kept = []
    for name, score in found:
        if score >= least:
            kept.append((name, score))
    return kept
# --- answer ends ---


'''
rest = '''def by_parts(parts, chunks, k, least):
    """One search for each part, only the matches that reach the floor,
    and turns between the results."""
    lists = []
    for part in parts:
        lists.append(names_of(above(search(part, chunks, k), least)))
    return take_turns(lists, k)


'''
main = '''if __name__ == "__main__":
    got = above([("a", 0.5), ("b", 0.2)], 0.35)
    if got != [("a", 0.5)]:
        print(f"NOT OK: a match under the floor is left out: [('a', 0.5)]; got {got}")
        sys.exit(1)
    got = above([("a", 0.35)], 0.35)
    if got != [("a", 0.35)]:
        print(f"NOT OK: a match that is exactly the floor stays: [('a', 0.35)]; got {got}")
        sys.exit(1)
    got = above([("a", 0.9), ("b", 0.1), ("c", 0.6)], 0.35)
    if got != [("a", 0.9), ("c", 0.6)]:
        print(f"NOT OK: every pair is looked at, also after a weak one; got {got}")
        sys.exit(1)
    given = [("a", 0.1), ("b", 0.1), ("c", 0.5)]
    above(given, 0.35)
    if given != [("a", 0.1), ("b", 0.1), ("c", 0.5)]:
        print(f"NOT OK: the list that was handed over stays as it was; it is now {given}")
        sys.exit(1)

    print(f"one question in {len(PARTS)} parts, {len(CHUNKS)} chunks, room for {ROOM}, "
          f"and a floor of {LEAST:.2f}\\n")
    for number, part in enumerate(PARTS, start=1):
        print(f"part {number}: {part}")
        found = above(search(part, CHUNKS, ROOM), LEAST)
        for name, score in found:
            print(f"  {score:.3f}  {name}")
        if len(found) == 0:
            print("  nothing reaches the floor")
    print(f"taken in turns: {', '.join(by_parts(PARTS, CHUNKS, ROOM, LEAST))}")
    print("OK")
'''
(pkg / 'starter.py').write_text(starter_doc + top + functions + turns + stub + rest + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + functions + turns + answer + rest + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Question parts lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
the search and the turns against ones made another way.
tests/test_measurements.py measures one search for a whole question against
one for each part on seeded chunks. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "one-search-for-each-part-of-a-question"
version = "0.1.0"
description = "Search a question one part at a time and let the results take turns, so that every part has a chunk to be answered from: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')
