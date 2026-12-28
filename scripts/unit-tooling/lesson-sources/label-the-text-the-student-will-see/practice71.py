"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/label-the-text-the-student-will-see/python/src/seen_text')
solution = (pkg / 'solution.py').read_text(encoding='utf-8')
data = solution[solution.index("LIMIT = 12"):solution.index("def cut(text, limit):")]
assert data.endswith('    return "question"\n\n\n'), repr(data[-40:])
rest = solution[solution.index("def labels_shipped(tickets):"):solution.index('if __name__ == "__main__":')]
assert rest.endswith('    return out\n\n\n'), repr(rest[-40:])

top = '''import sys

'''
starter_doc = '''"""Practice: change one behavior of the worked example.

The count showed where the cut hurts: in five tickets the request comes at
the end, after the story. The team keeps the student at twelve words, and
changes which twelve: the first half of them from the start of the
ticket, and the rest from its end. As this file is written, cut takes the
first words only. Change it so that a text that is longer than the limit
gives its first limit // 2 words followed by its last words, limit words
in all, and a shorter text comes back as it is.

Hint: a slice from len(words) - tail takes the last tail words. A slice
from -tail does too, except when tail is 0: then it takes the whole list.

Expected: one label of twelve depends on words that the student never
sees, where the cut at the start left five.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: the student sees the start and the end
of a long ticket. Everything outside the marked region is the practice
starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def cut(text, limit):
    """Your change goes here. As shipped the student sees the first
    `limit` words of the text."""
    return " ".join(text.split()[:limit])
'''
answer = '''# --- answer begins ---
def cut(text, limit):
    """The text as the student sees it: all of a text of up to `limit`
    words, and of a longer one its first limit // 2 words and its last
    words, `limit` in all."""
    words = text.split()
    if len(words) <= limit:
        return " ".join(words)
    head = limit // 2
    tail = limit - head
    return " ".join(words[:head] + words[len(words) - tail:])
# --- answer ends ---
'''
main = '''

''' + rest + '''if __name__ == "__main__":
    got = cut("a b c d e f g h i j", 4)
    if got != "a b i j":
        print(f"NOT OK: of ten words and a limit of 4, the first two and the last two are kept; got {got!r}")
        sys.exit(1)
    got = cut("a b c", 4)
    if got != "a b c":
        print(f"NOT OK: a text that is not longer than the limit comes back as it is; got {got!r}")
        sys.exit(1)
    got = cut("a b c d e f g", 5)
    if got != "a b e f g":
        print(f"NOT OK: with a limit of 5, two words come from the start and three from the end; got {got!r}")
        sys.exit(1)
    got = cut("a b c", 0)
    if got != "":
        print(f"NOT OK: with a limit of 0 nothing is kept; got {got!r}")
        sys.exit(1)

    moved = changed(TICKETS, LIMIT)
    print(f"{len(TICKETS)} tickets; the student reads {LIMIT // 2} words from the start and {LIMIT - LIMIT // 2} from the end")
    print(f"labels that depend on words the student never sees: {len(moved)}")
    for ticket in moved:
        print(f"  {ticket}  from the whole text {labels_shipped(TICKETS)[ticket]}, from the cut text {labels_seen(TICKETS, LIMIT)[ticket]}")
    print("\\nOK")
'''
(pkg / 'starter.py').write_text(starter_doc + top + data + stub + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + data + answer + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Seen text lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every changed label against one found another way, from the place of the first
sign in each ticket. tests/test_measurements.py holds the seeded property
checks and the measurement of what shipped. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "label-the-text-the-student-will-see"
version = "0.1.0"
description = "Cut each text as the student will see it before the teacher labels it, and count the labels that depend on words past the cut: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')
