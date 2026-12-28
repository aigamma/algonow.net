"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/repeat-the-table-header-in-every-chunk/python/src/table_chunks')
solution = (pkg / 'solution.py').read_text(encoding='utf-8')

def segment(start, end):
    return solution[solution.index(start):solution.index(end)]

table = segment('TABLE = [', 'SIZE = 4')
with_header = segment('def with_header(lines, size):', 'def name_of(row):')
find = segment('def name_of(row):', 'def readable(chunks, header):')

top = '''import sys

CAPTION = "The plans of Orbit, with the price in euros for a month."
''' + table + '''SIZE = 5        # the most lines that a chunk may have, with its caption
HEAD = 2        # the lines of the header: the names of the columns, and the rule under them


'''
starter_doc = '''"""Practice: change one behavior of the worked example.

The table has a caption, a line above it that says what the numbers
are. As the file is written, with_caption puts the caption on top of
the first chunk only, and that chunk is one line longer than it may be.
Change with_caption so that every chunk begins with the caption, then
the header, then rows, with at most `size` lines in all. No row may be
left out.

Hint: a chunk with a caption has room for one line less. Ask
with_header for chunks of size - 1, and put the caption on top of each.

Expected: 4 of 4 chunks begin with the caption, and the longest has 5
lines.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: every chunk begins with the caption
and the header. Everything outside the marked region is the practice
starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def with_caption(caption, lines, size):
    """Your change goes here. As shipped: the chunks of the worked
    example, and the caption on top of the first one."""
    chunks = with_header(lines, size)
    if chunks:
        chunks[0] = [caption] + chunks[0]
    return chunks


'''
answer = '''# --- answer begins ---
def with_caption(caption, lines, size):
    """Chunks of a table: each begins with the caption and the header,
    and has at most `size` lines in all."""
    chunks = []
    for chunk in with_header(lines, size - 1):
        chunks.append([caption] + chunk)
    return chunks
# --- answer ends ---


'''
main = '''if __name__ == "__main__":
    got = with_caption("about", ["names", "-----", "row 1", "row 2", "row 3", "row 4"], 5)
    for number, chunk in enumerate(got, start=1):
        if chunk[0] != "about":
            print(f"NOT OK: every chunk begins with the caption; chunk {number} begins with {chunk[0]!r}")
            sys.exit(1)
    for chunk in got:
        if len(chunk) > 5:
            print(f"NOT OK: a chunk has at most 5 lines, its caption counted; got {len(chunk)}")
            sys.exit(1)
    rows = []
    for chunk in got:
        rows += chunk[3:]
    if rows != ["row 1", "row 2", "row 3", "row 4"]:
        print(f"NOT OK: every row is in one chunk, in its order; got {rows}")
        sys.exit(1)

    chunks = with_caption(CAPTION, TABLE, SIZE)
    print(f"a table of {len(TABLE) - HEAD} rows with a caption, in chunks of at most {SIZE} lines\\n")
    print(f"{len(chunks)} chunks, and this one holds the row of Team")
    print("    " + "\\n    ".join(chunk_of(chunks, "Team")))
    begin = 0
    longest = 0
    for chunk in chunks:
        if chunk[0] == CAPTION:
            begin += 1
        longest = max(longest, len(chunk))
    print(f"\\n{begin} of {len(chunks)} chunks begin with the caption, and the longest has {longest} lines")
    print("\\nOK")
'''
(pkg / 'starter.py').write_text(starter_doc + top + with_header + stub + find + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + with_header + answer + find + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Table chunks lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every list of chunks against one made another way. tests/test_measurements.py
holds the seeded property checks and the measurement of what shipped. Nothing
else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "repeat-the-table-header-in-every-chunk"
version = "0.1.0"
description = "Cut a table into chunks that each begin with its header, where chunks of plain lines left most rows without the names of their columns: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')
