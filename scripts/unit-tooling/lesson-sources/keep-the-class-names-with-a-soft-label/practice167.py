"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/keep-the-class-names-with-a-soft-label/python/src/class_names')

top = '''import sys

CLASSES = ["account", "billing", "other", "returns", "shipping"]   # the training code, sorted
RENAMED = {"misc": "other"}                                         # an old name, and its new one

ROWS = [
    {"text": "where is my parcel",
     "classes": ["account", "billing", "other", "shipping"],
     "shares": [0.02, 0.03, 0.05, 0.90]},
    {"text": "I was charged twice",
     "classes": ["account", "billing", "other", "shipping"],
     "shares": [0.04, 0.90, 0.04, 0.02]},
    {"text": "I want to send the shoes back",
     "classes": ["account", "billing", "other", "returns", "shipping"],
     "shares": [0.02, 0.03, 0.05, 0.80, 0.10]},
    {"text": "I cannot log in",
     "classes": ["shipping", "account", "returns", "other", "billing"],
     "shares": [0.02, 0.85, 0.01, 0.08, 0.04]},
    # written when the class other was still called misc
    {"text": "the app keeps crashing",
     "classes": ["account", "billing", "misc", "shipping"],
     "shares": [0.10, 0.05, 0.70, 0.15]},
]


'''
starter_doc = '''"""Practice: change one behavior of the worked example.

A class can also change its name. The oldest rows were written when the
class other was still called misc, and as shipped by_name refuses such
a row, since the training code has no class of that name. Change
by_name so that an old name is read under its new name: RENAMED has
the old names. A name that is neither a class nor an old name is still
refused, and so is a row that has a class under both of its names. The
row itself is not changed.

Expected:   the row that still says misc teaches other 0.70
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: an old name of a class is read under
its new name.
Everything outside the marked region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def by_name(row, classes):
    """Your change goes here. As shipped: the shares of a row under their
    own names, in the order of the training code. A name that the
    training code does not have, or that the row has twice, is refused."""
    said = {}
    for name, share in zip(row["classes"], row["shares"], strict=True):
        if name not in classes:
            raise ValueError(f"the row names the class {name}, which the training code lacks")
        if name in said:
            raise ValueError(f"the row names the class {name} twice")
        said[name] = share
    target = []
    for name in classes:
        target.append(said.get(name, 0.0))
    return target


'''
answer = '''# --- answer begins ---
def by_name(row, classes):
    """The shares of a row under the names that the training code has,
    in its order. An old name is read as its new one before anything is
    asked of it, so a name that is neither a class nor an old name is
    refused, and so is a class that the row has under both names."""
    said = {}
    for name, share in zip(row["classes"], row["shares"], strict=True):
        name = RENAMED.get(name, name)
        if name not in classes:
            raise ValueError(f"the row names the class {name}, which the training code lacks")
        if name in said:
            raise ValueError(f"the row names the class {name} twice")
        said[name] = share
    target = []
    for name in classes:
        target.append(said.get(name, 0.0))
    return target
# --- answer ends ---


'''
main = '''def top(shares, classes):
    """The class with the largest share, and that share."""
    place = shares.index(max(shares))
    return classes[place], shares[place]


if __name__ == "__main__":
    old = ROWS[4]
    before = repr(old)
    try:
        got = by_name(old, CLASSES)
    except ValueError:
        print("NOT OK: the row that still says misc is refused; RENAMED says that misc is the "
              "class other now, so read the share of misc as that of other")
        sys.exit(1)
    except KeyError:
        print("NOT OK: by_name stopped with a KeyError; most names are not in RENAMED, and "
              "RENAMED.get(name, name) gives such a name back as it is")
        sys.exit(1)
    if abs(got[2] - 0.70) > 1e-9:
        print(f"NOT OK: the row that still says misc gives the class other {got[2]:.2f}; the "
              "share of misc, 0.70, belongs to other")
        sys.exit(1)
    if repr(old) != before:
        print("NOT OK: by_name changed the row that it read; give the new name to a variable "
              "of your own, and leave the list of the row as it is")
        sys.exit(1)
    try:
        by_name({"classes": ["billing", "spam"], "shares": [0.6, 0.4]}, CLASSES)
        print("NOT OK: a row that names the class spam went through; a name that is neither "
              "a class nor an old name is still refused")
        sys.exit(1)
    except ValueError:
        pass
    try:
        by_name({"classes": ["misc", "other", "billing"], "shares": [0.3, 0.4, 0.3]}, CLASSES)
        print("NOT OK: a row with a share for misc and one for other went through; the two "
              "are one class, so the row names it twice, and one of the shares would be lost")
        sys.exit(1)
    except ValueError:
        pass
    print(f"{'text':<31}with the rule")
    for row in ROWS:
        new = top(by_name(row, CLASSES), CLASSES)
        print(f"{row['text']:<31}{new[0]} {new[1]:.2f}")
    new = top(got, CLASSES)
    print(f"the row that still says misc teaches {new[0]} {new[1]:.2f}")
    print("OK")
'''
(pkg / 'starter.py').write_bytes((starter_doc + top + stub + main).encode('utf-8'))
(pkg / 'practice_answer.py').write_bytes((answer_doc + top + answer + main).encode('utf-8'))
(pkg / '__init__.py').write_bytes(b'''"""Class names lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every function. tests/test_measurements.py trains a small student on seeded
soft labels that are read both ways. Nothing else is needed.
"""
''')
for name in ('starter.py', 'practice_answer.py'):
    text = (pkg / name).read_text(encoding='utf-8')
    assert text.isascii(), name
    assert all(len(line) <= 100 for line in text.splitlines()), [line for line in text.splitlines() if len(line) > 100]
print('practice files written')
