"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/name-chunks-by-content-not-by-position/python/src/chunk_ids')
solution = (pkg / 'solution.py').read_text(encoding='utf-8')
by_content = solution[solution.index("def id_by_content(document, place, text):"):solution.index("def index(document, chunks, make_id):")]
assert by_content.endswith('    return f"{document}-{digest[:12]}"\n\n\n'), repr(by_content[-60:])

top = '''import hashlib
import sys

DOCUMENT = "handbook"

CHUNKS = [
    "Orders ship in two working days.",
    "Keep the receipt.",
    "Returns are accepted for 60 days.",
    "Keep the receipt.",
    "Refunds go to the card that was used.",
    "Keep  the receipt.",                      # the same words, with two spaces
]


'''
starter_doc = '''"""Practice: change one behavior of the worked example.

The handbook now says one sentence three times, once in each of three
sections. An id that is made from the text alone is the same for all
three chunks, and an index by id holds four chunks where the document has
six. As this file is written, ids gives every chunk the id of its text.
Change it so that the second chunk with a text gets -2 at the end of its
id, and the third -3, while the first keeps the id as it is.

Hint: a dictionary can count how often each id has been made so far:
get gives the count, or 0 when the id is new.

Expected: six chunks, six different ids.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: ids counts how often each id has been
made, and gives a later chunk with the same text a number at the end.
Everything outside the marked region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def ids(document, chunks):
    """Your change goes here. As shipped every chunk gets the id of its
    text, so that chunks with the same text share one id."""
    out = []
    for place, text in enumerate(chunks):
        out.append(id_by_content(document, place, text))
    return out
'''
answer = '''# --- answer begins ---
def ids(document, chunks):
    """The id of each chunk, in order. The first chunk with a text keeps
    the id of the text; a later one gets its number at the end."""
    seen = {}
    out = []
    for place, text in enumerate(chunks):
        plain = id_by_content(document, place, text)
        seen[plain] = seen.get(plain, 0) + 1
        if seen[plain] == 1:
            out.append(plain)
        else:
            out.append(f"{plain}-{seen[plain]}")
    return out
# --- answer ends ---
'''
main = '''

if __name__ == "__main__":
    plain = id_by_content(DOCUMENT, 0, "Keep the receipt.")
    got = ids(DOCUMENT, ["Keep the receipt.", "Gift cards cannot be returned.", "Keep the receipt."])
    if len(set(got)) != 3:
        print(f"NOT OK: two chunks with the same text need two ids; got {len(set(got))} different ids for 3 chunks")
        sys.exit(1)
    if got[0] != plain:
        print(f"NOT OK: the first chunk with a text keeps the id without a number, so that the ids in use stay good; got {got[0]}")
        sys.exit(1)
    got = ids(DOCUMENT, ["Keep the receipt.", "Keep the receipt.", "Keep the receipt."])
    if got != [plain, plain + "-2", plain + "-3"]:
        print(f"NOT OK: the second chunk with a text gets -2 at the end of its id, and the third -3; got the endings {[one[len(plain):] for one in got]}")
        sys.exit(1)
    got = ids(DOCUMENT, ["Keep the receipt.", "Keep  the receipt."])
    if got != [plain, plain + "-2"]:
        print(f"NOT OK: texts with the same words are the same text, whatever their spaces; got the endings {[one[len(plain):] for one in got]}")
        sys.exit(1)

    before = []
    for place, text in enumerate(CHUNKS):
        before.append(id_by_content(DOCUMENT, place, text))
    made = ids(DOCUMENT, CHUNKS)
    print(f"{len(CHUNKS)} chunks, and one sentence three times")
    print(f"without the change: {len(set(before))} different ids")
    print(f"with the change:    {len(set(made))} different ids")
    for chunk_id, text in zip(made, CHUNKS):
        print(f"  {chunk_id:<26}{text}")
    print("\\nOK")
'''
(pkg / 'starter.py').write_text(starter_doc + top + by_content + stub + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + by_content + answer + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Chunk id lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every id against one made another way, word by word, and every verdict against
a search for the text itself. tests/test_measurements.py holds the seeded
property checks and the measurement of what shipped. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "name-chunks-by-content-not-by-position"
version = "0.1.0"
description = "Make the id of a chunk from its document and a hash of its own text, so that it keeps its id when other chunks move and a changed text is noticed: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')
