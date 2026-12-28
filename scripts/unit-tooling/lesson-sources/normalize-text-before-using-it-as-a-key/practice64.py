"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/normalize-text-before-using-it-as-a-key/python/src/text_keys')
solution = (pkg / 'solution.py').read_text(encoding='utf-8')
data = solution[solution.index("RECORDS = ["):solution.index("def key_shipped(text):")]
assert data.endswith('    ("c12", "max berg "),\n]\n\n\n'), repr(data[-60:])
steps = solution[solution.index("def one_form(text):"):solution.index("def key(text):")]
assert steps.endswith('    return " ".join(text.split())\n\n\n'), repr(steps[-60:])
grouping = solution[solution.index("def group(records, make_key):"):solution.index('if __name__ == "__main__":')]
assert grouping.endswith('    return groups\n\n\n'), repr(grouping[-40:])

top = '''import sys
import unicodedata

'''
more = '''MORE = [
    ("c13", "\\ufeffMax Berg"),             # the first field of a file that begins with a byte order mark
    ("c14", "Zo\\u00eb\\u200b Lambert"),     # a zero-width space, copied from a chat window
    ("c15", "Grif\\u00adfin Shaw"),         # a soft hyphen, where a web page may break the word
]

INVISIBLE = ["\\ufeff", "\\u200b", "\\u00ad"]     # a byte order mark, a zero-width space, a soft hyphen


'''
starter_doc = '''"""Practice: change one behavior of the worked example.

Three more conversations arrive. Their names hold characters that cannot
be seen, and that the key keeps: a byte order mark from the start of a
file, a zero-width space, and a soft hyphen. As this file is written,
visible gives a text back as it came, and the fifteen conversations are
counted as eight customers. Change it so that it removes every character
that is listed in INVISIBLE.

Hint: replace gives a copy of a text with every occurrence of one piece
swapped for another, and the other piece can be the empty text.

Expected: fifteen conversations, five customers.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: visible removes the characters that
cannot be seen before the key is made. Everything outside the marked region
is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def visible(text):
    """Your change goes here. As shipped the text comes back as it came."""
    return text
'''
answer = '''# --- answer begins ---
def visible(text):
    """The text without the characters that are listed in INVISIBLE."""
    for mark in INVISIBLE:
        text = text.replace(mark, "")
    return text
# --- answer ends ---
'''
main = '''

def worked_key(text):
    """The key as the worked example makes it."""
    return squeeze(fold_case(one_form(text)))


def key(text):
    """The key with one step before the others: it has to be the first,
    because a mark between a letter and its accent would keep them apart."""
    return squeeze(fold_case(one_form(visible(text))))


''' + grouping + '''if __name__ == "__main__":
    got = visible("\\ufeffMax")
    if got != "Max":
        print(f"NOT OK: a byte order mark at the start is removed, so that 'Max' is left; got {ascii(got)}")
        sys.exit(1)
    got = visible("Max\\u200b Berg")
    if got != "Max Berg":
        print(f"NOT OK: a mark inside a text is removed too, and not only at its ends; got {ascii(got)}")
        sys.exit(1)
    got = visible("Grif\\u00adfin\\u00ad Shaw")
    if got != "Griffin Shaw":
        print(f"NOT OK: every occurrence of a mark is removed, and not only the first; got {ascii(got)}")
        sys.exit(1)
    got = visible("Jos\\u00e9 Pe\\u00f1a")
    if got != "Jos\\u00e9 Pe\\u00f1a":
        print(f"NOT OK: nothing else is removed: letters with accents and spaces stay; got {ascii(got)}")
        sys.exit(1)

    records = RECORDS + MORE
    before = group(records, worked_key)
    customers = group(records, key)
    print(f"{len(records)} conversations: the twelve of the worked example, and three more")
    print(f"without the change: {len(before)} customers")
    print(f"with the change:    {len(customers)} customers")
    for name_key, ids in customers.items():
        print(f"  {ascii(name_key):<20}{' '.join(ids)}")
    print("\\nOK")
'''
(pkg / 'starter.py').write_text(starter_doc + top + data + more + steps + stub + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + data + more + steps + answer + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Text key lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every key against a longer recipe that works on texts taken apart into their
pieces. tests/test_measurements.py holds the seeded property checks and the
measurement of what shipped. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "normalize-text-before-using-it-as-a-key"
version = "0.1.0"
description = "Make a key for matching from a text: one Unicode form, case folded, spaces squeezed, so that one name is one key however it was typed: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')
