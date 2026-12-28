"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/write-to-a-temporary-file-then-rename/python/src/atomic_write')
solution = (pkg / 'solution.py').read_text(encoding='utf-8')
data = solution[solution.index("YESTERDAY = ["):solution.index("FAILS_AFTER = 3")]
assert data.endswith('{"id": "t08", "label": "billing"}]\n'), repr(data[-60:])
worked = solution[solution.index("def write_then_rename(path, records):"):solution.index("def read(path):")]
assert worked.endswith('    os.replace(temporary, path)\n\n\n'), repr(worked[-60:])
body = worked[worked.index('    temporary = path + ".tmp"'):].rstrip('\n') + '\n'
reader = solution[solution.index("def read(path):"):solution.index('if __name__ == "__main__":')]
assert reader.endswith('    return records\n\n\n'), repr(reader[-40:])

top = '''import json
import os
import sys
import tempfile

'''
starter_doc = '''"""Practice: change one behavior of the worked example.

The rename protects a reader from half a file. It does not protect anyone
from a whole file that is wrong: when the export comes back empty, the
worked example puts an empty file in place of yesterday's. Change
write_then_rename so that with no records at all it leaves the file as it
was: remove the temporary file and raise ValueError.

Hint: count the records as they are written. After the with block, and
before the rename, look at the count.

Expected: an empty export is refused, the file still holds 6 records, and
no temporary file is left.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: with no records at all,
write_then_rename removes the temporary file, raises ValueError, and leaves
the file as it was. Everything outside the marked region is the practice
starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def write_then_rename(path, records):
    """Your change goes here. As shipped an empty export replaces the file."""
''' + body
answer = '''# --- answer begins ---
def write_then_rename(path, records):
    """Write the records under a temporary name beside the file, and put
    the new file in place of the old one when all are written. With no
    records at all, leave the file as it was."""
    temporary = path + ".tmp"
    written = 0
    with open(temporary, "w", encoding="utf-8", newline="\\n") as out:
        for record in records:
            out.write(json.dumps(record) + "\\n")
            written += 1
        out.flush()
        os.fsync(out.fileno())
    if written == 0:
        os.remove(temporary)
        raise ValueError("no records: the file is left as it was")
    os.replace(temporary, path)
# --- answer ends ---
'''
main = '''if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as folder:
        path = os.path.join(folder, "tickets.jsonl")
        write_then_rename(path, YESTERDAY)
        refused = None
        try:
            write_then_rename(path, iter([]))            # a source that has nothing to hand out
        except ValueError as error:
            refused = str(error)
        except TypeError:
            print("NOT OK: the records can come one at a time from a source that has no length: count them as they are written")
            sys.exit(1)
        if refused is None:
            print(f"NOT OK: an export with no records must be refused with ValueError; no error was raised, and the file now holds {len(read(path))} records")
            sys.exit(1)
        if read(path) != YESTERDAY:
            print(f"NOT OK: the refusal came too late: the file must still hold yesterday's {len(YESTERDAY)} records, and it holds {len(read(path))}")
            sys.exit(1)
        if os.path.exists(path + ".tmp"):
            print("NOT OK: the empty temporary file is still there: remove it before the error is raised")
            sys.exit(1)

        print(f"yesterday's file holds {len(YESTERDAY)} records; today's export is empty")
        print(f"the write is refused: {refused}")
        print(f"the file still holds {len(read(path))} records, and no temporary file is left")
        write_then_rename(path, TODAY)
        print(f"an export of {len(TODAY)} records replaces the file as before: {len(read(path))} records")
    print("\\nOK")
'''
(pkg / 'starter.py').write_text(starter_doc + top + data + '\n\n' + stub + '\n\n' + reader + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + data + '\n\n' + answer + '\n\n' + reader + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Atomic write lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
what a reader finds at every moment of a write, by stopping the source after
every possible number of records. tests/test_measurements.py holds the seeded
property checks and the measurement of what shipped. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "write-to-a-temporary-file-then-rename"
version = "0.1.0"
description = "Write a file under a temporary name beside it and rename it when every record is written, so that no reader finds half a file: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')
