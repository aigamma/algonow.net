"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/turn-top-log-probabilities-into-soft-labels/python/src/logprob_labels')
solution = (pkg / 'solution.py').read_text(encoding='utf-8')

def block(start, end):
    return solution[solution.index(start):solution.index(end)]

functions = block('def held(top, labels):', 'def top_label(probs):')
shipped = block('def label_of(token, labels):', 'def as_shipped(top, labels):')
assert 'def soft_label(top, labels, least):' in functions and 'name = token.strip().lower()' in shipped

data = '''LABELS = ("billing", "access", "account", "bug")
LEAST = 0.90     # the least share of what is seen that the labels must hold

# One answer of a teacher whose tokenizer cuts a label in two: only the
# first piece of the label stands where the answer begins.
CUT = [(" bill", -0.174), (" acc", -2.813), (" bug", -3.219),
       ("Access", -3.507), (" account", -4.605)]


'''
top = 'import math\nimport sys\n\n' + data
starter_doc = '''"""Practice: change one behavior of the worked example.

Another teacher cuts a label in two: " bill" and "ing". Only the first
piece stands where the answer begins, so no token is a whole label. Change
label_of so that a token also counts for a label when the label begins with
it. A token that begins two labels counts for neither, and so does a token
with nothing in it. As the file is written, label_of counts only a token
that is a whole label.

Expected: " bill" counts for billing, and " acc" for no label.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: a token also counts for a label when
the label begins with it, unless it begins two labels or has nothing in it.
Everything outside the marked region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = shipped.replace('''    """The label that a token is a form of, or None: the token without the
    space around it, and in lower case."""''', '''    """Your change goes here. As shipped: the label that a token is a whole
    form of, or None."""''')
assert stub != shipped
answer = '''# --- answer begins ---
def label_of(token, labels):
    """The label that a token is a form of or the beginning of, or None. A
    token that begins two labels counts for neither, and so does a token
    with nothing in it."""
    name = token.strip().lower()
    if name == "":
        return None
    found = None
    for label in labels:
        if label.startswith(name):
            if found is not None:
                return None
            found = label
    return found
# --- answer ends ---


'''
main = '''if __name__ == "__main__":
    got = label_of(" bill", LABELS)
    if got != "billing":
        print(f"NOT OK: the beginning of a label counts for it: ' bill' is billing; got {got!r}")
        sys.exit(1)
    got = label_of(" acc", LABELS)
    if got is not None:
        print(f"NOT OK: ' acc' begins access and account, so it counts for neither; got {got!r}")
        sys.exit(1)
    got = label_of(" ", ("bug",))
    if got is not None:
        print(f"NOT OK: a token with nothing in it counts for no label; got {got!r}")
        sys.exit(1)
    got = label_of(" Bug", LABELS)
    if got != "bug":
        print(f"NOT OK: a whole label still counts: ' Bug' is bug; got {got!r}")
        sys.exit(1)
    got = label_of(" billings", LABELS)
    if got is not None:
        print(f"NOT OK: a token that is longer than a label is no form of it; got {got!r}")
        sys.exit(1)

    print(f"{len(LABELS)} labels, and a teacher whose tokenizer cuts a label in two\\n")
    for token, logprob in CUT:
        label = label_of(token, LABELS)
        if label is None:
            label = "no label"
        print(f"{token!r:<11}counts for {label}")
    probs, share = soft_label(CUT, LABELS, LEAST)
    line = ""
    for label in LABELS:
        line += f"{label} {probs[label]:.2f}, "
    print(f"\\n{line}with {share:.2f} of what is seen on labels")
    print("OK")
'''
(pkg / 'starter.py').write_text(starter_doc + top + stub + functions + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + answer + functions + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Log probability labels lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
the soft label against one made another way. tests/test_measurements.py
measures what shipped, the rule, and the top token alone on the answers of a
made-up teacher. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "turn-top-log-probabilities-into-soft-labels"
version = "0.1.0"
description = "Add up every form of a label among a teacher's top tokens, scale the sums to one, and set aside an answer that is no label: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')
