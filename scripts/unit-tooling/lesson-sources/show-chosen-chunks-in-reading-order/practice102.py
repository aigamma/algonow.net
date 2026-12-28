"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/show-chosen-chunks-in-reading-order/python/src/reading_order')
solution = (pkg / 'solution.py').read_text(encoding='utf-8')
assert 'return sorted(chosen, key=lambda chunk: (first[chunk[0]], chunk[1]))' in solution

top = '''import sys

# the four chosen chunks of the worked example in reading order: document, place, and text
LISTING = [
    ("guide", 1, "export the data of the old workspace"),
    ("guide", 3, "import the file into the new workspace"),
    ("guide", 4, "delete the data of the old workspace"),
    ("faq", 2, "moving data does not move the members"),
]
GAP = "[a part of this document is left out here]"


'''
starter_doc = '''"""Practice: change one behavior of the worked example.

The chosen chunks of the guide are places 1, 3, and 4. Place 2 was not
chosen, and nothing in the prompt says so: the steps read as if nothing
came between the first and the third. As the file is written, with_gaps
gives the texts of the listing one after another. Change with_gaps so
that it puts GAP between two chunks of the same document when a place
between them is missing.

Hint: keep the document and the place of the chunk before in a name of
its own. After place 1 comes place 2: a later place leaves a gap.

Expected: 1 gap is marked, between places 1 and 3 of the guide.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: GAP stands between two chunks of the
same document when a place between them is missing. Everything outside
the marked region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def with_gaps(listing):
    """Your change goes here. As shipped: the texts of the listing, one
    after another."""
    lines = []
    for document, place, text in listing:
        lines.append(text)
    return lines


'''
answer = '''# --- answer begins ---
def with_gaps(listing):
    """The texts of the listing, with GAP between two chunks of the same
    document when a place between them is missing."""
    lines = []
    before = None
    for document, place, text in listing:
        if before is not None and before[0] == document and place > before[1] + 1:
            lines.append(GAP)
        lines.append(text)
        before = (document, place)
    return lines
# --- answer ends ---


'''
main = '''if __name__ == "__main__":
    got = with_gaps([("guide", 1, "first"), ("guide", 3, "third")])
    if got != ["first", GAP, "third"]:
        print(f"NOT OK: place 2 is missing between places 1 and 3: GAP stands there; got {got!r}")
        sys.exit(1)
    got = with_gaps([("guide", 3, "third"), ("guide", 4, "fourth")])
    if got != ["third", "fourth"]:
        print(f"NOT OK: place 4 follows place 3, so nothing is missing; got {got!r}")
        sys.exit(1)
    got = with_gaps([("guide", 4, "fourth"), ("faq", 6, "sixth")])
    if got != ["fourth", "sixth"]:
        print(f"NOT OK: another document begins, so nothing is missing there; got {got!r}")
        sys.exit(1)

    lines = with_gaps(LISTING)
    print(f"{len(LISTING)} chunks in reading order, and what is left out between them\\n")
    for line in lines:
        print(line)
    print(f"\\ngaps marked: {lines.count(GAP)}")
    print("\\nOK")
'''
(pkg / 'starter.py').write_text(starter_doc + top + stub + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + answer + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Reading order lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every listing against one made another way.
tests/test_measurements.py holds the measurement of what shipped on seeded
questions. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "show-chosen-chunks-in-reading-order"
version = "0.1.0"
description = "Choose retrieved chunks by score, and show the chosen chunks of one document in the order in which they stand in it: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')
