"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/decode-bytes-strictly-and-count-what-is-not-utf-8/python/src/strict_decode')
solution = (pkg / 'solution.py').read_text(encoding='utf-8')
assert '            return data.decode(encoding), encoding\n' in solution

top = '''import sys

# four records of one export file: the first one begins with the byte order mark
RECORDS = [
    b"\\xef\\xbb\\xbfid-1001 caf\\xc3\\xa9 order not delivered",
    b"id-1002 the invoice is wrong",
    b"id-1003 na\\xc3\\xafve question about the plan",
    b"id-9001 a ticket of another team",
]
KNOWN = {"id-1001", "id-1002", "id-1003"}


'''
starter_doc = '''"""Practice: change one behavior of the worked example.

The new helpdesk begins every export file with a byte order mark: three
bytes that say that the file is UTF-8. Read as plain UTF-8, they become
one invisible character at the start of the first record. As the file is
written, text_of reads plain UTF-8, so the first ticket of a file has an
id that matches nothing. Change text_of so that a mark at the start is
skipped, and nothing else is.

Hint: the encoding "utf-8-sig" reads UTF-8 and skips a mark at the
start, if there is one.

Expected: 3 of 4 ids are known.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: the bytes are read as UTF-8, and a
byte order mark at the start is skipped. Everything outside the marked
region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def text_of(data):
    """Your change goes here. As shipped: the bytes, read strictly as
    plain UTF-8."""
    return data.decode("utf-8")


'''
answer = '''# --- answer begins ---
def text_of(data):
    """The bytes, read strictly as UTF-8, without a byte order mark at
    the start if there is one."""
    return data.decode("utf-8-sig")
# --- answer ends ---


'''
main = '''if __name__ == "__main__":
    got = text_of(b"\\xef\\xbb\\xbfid-1")
    if got != "id-1":
        print(f"NOT OK: a mark at the start is skipped: 'id-1'; got {ascii(got)}")
        sys.exit(1)
    got = text_of(b"id-2")
    if got != "id-2":
        print(f"NOT OK: a record without a mark keeps its first sign: 'id-2'; got {ascii(got)}")
        sys.exit(1)
    got = text_of(b"id-3 \\xef\\xbb\\xbf mark")
    if got != "id-3 \\ufeff mark":
        print(f"NOT OK: a mark that is not at the start stays; got {ascii(got)}")
        sys.exit(1)
    try:
        got = text_of(b"\\xef\\xbc\\x81 urgent")
    except UnicodeDecodeError:
        got = "an error"
    if got != "\\uff01 urgent":
        print(f"NOT OK: a character that begins with the byte EF is no mark; got {ascii(got)}")
        sys.exit(1)

    print(f"{len(RECORDS)} records of one file, which begins with a byte order mark\\n")
    known = 0
    for data in RECORDS:
        ticket = text_of(data).split()[0]
        print(f"{ascii(ticket):<16}{'known' if ticket in KNOWN else 'not known'}")
        known += ticket in KNOWN
    print(f"\\n{known} of {len(RECORDS)} ids are known")
    print("\\nOK")
'''
(pkg / 'starter.py').write_text(starter_doc + top + stub + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + answer + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Strict decode lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every decoded record against one made another way.
tests/test_measurements.py holds the measurement of what shipped on seeded
records from two sources. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "decode-bytes-strictly-and-count-what-is-not-utf-8"
version = "0.1.0"
description = "Decode records strictly as UTF-8, read the ones that fail with a second known encoding, set aside what fits neither, and count each kind: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')
