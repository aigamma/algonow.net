"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/take-the-teacher-answer-after-the-last-marker/python/src/answer_marker')
solution = (pkg / 'solution.py').read_text(encoding='utf-8')
data = solution[solution.index('MARKER = "Answer:"'):solution.index("def label_shipped(output):")]
assert data.endswith('    ("t12", "The order was sent to an old address.\\nAnswer: shipping"),\n]\n\n\n'), repr(data[-80:])
rest = solution[solution.index("def read(output, labels):"):solution.index("def short(text, width):")]
assert rest.endswith('    return kept, rejected\n\n\n'), repr(rest[-40:])

top = '''import sys

'''
more = '''MORE = [
    ("t13", "The customer was charged for a plan that had been cancelled.\\nAnswer: refund\\n(confidence: high)"),
    ("t14", "The trousers are too long, and the customer wants the shorter cut.\\nAnswer:\\nexchange\\n\\nI am fairly sure about this one."),
    ("t15", "The customer asks how to pay by bank transfer.\\nAnswer:\\n"),
]


'''
starter_doc = '''"""Practice: change one behavior of the worked example.

Three more outputs arrive, and the teacher has begun to write below its
answer: a note about its confidence, or a remark on a later line. As this
file is written, clean takes everything after the marker, so an answer with
a note under it is not one of the labels, and two good outputs are set
aside. Change clean so that it takes the first line that follows the
marker and holds any text.

Hint: strip without a value removes spaces and line ends at both ends, and
splitlines gives the lines of a text as a list. A text of nothing has no
first line.

Expected: of the fifteen outputs, eleven are kept and four are set aside.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: clean takes the first line after the
marker that holds any text. Everything outside the marked region is the
practice starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def clean(after):
    """Your change goes here. As shipped, everything after the marker is
    taken, without the spaces, line ends, and full stops around it, and in
    lower case."""
    return after.strip(" .\\n").lower()
'''
answer = '''# --- answer begins ---
def clean(after):
    """The first line after the marker that holds any text, without the
    spaces and full stops around it, and in lower case."""
    lines = after.strip().splitlines()
    if not lines:
        return ""
    return lines[0].strip(" .").lower()
# --- answer ends ---
'''
main = '''

''' + rest + '''if __name__ == "__main__":
    try:
        got = clean(" refund\\n(confidence: high)")
    except IndexError:
        got = "an IndexError"
    if got != "refund":
        print(f"NOT OK: a note on the line below the answer is not part of it: 'refund' is wanted; got {got!r}")
        sys.exit(1)
    try:
        got = clean("\\n\\nexchange\\nI am fairly sure.")
    except IndexError:
        got = "an IndexError"
    if got != "exchange":
        print(f"NOT OK: the answer may stand on the line below the marker: the first line that holds any text is wanted; got {got!r}")
        sys.exit(1)
    try:
        got = [clean(""), clean(" \\n ")]
    except IndexError:
        print("NOT OK: with nothing after the marker there is no first line: give back the empty text, and not an error")
        sys.exit(1)
    if got != ["", ""]:
        print(f"NOT OK: with nothing after the marker the empty text is wanted; got {got!r}")
        sys.exit(1)
    got = clean(" Account. ")
    if got != "account":
        print(f"NOT OK: the full stop and the capital still go: 'account' is wanted; got {got!r}")
        sys.exit(1)

    outputs = OUTPUTS + MORE
    kept, rejected = collect(outputs, LABELS)
    print(f"{len(outputs)} outputs: the twelve of the worked example, and three more")
    for ticket, label in kept[-2:]:
        print(f"{ticket}  kept as {label}")
    for ticket, reason in rejected[-1:]:
        print(f"{ticket}  set aside: {reason}")
    print(f"kept: {len(kept)}; set aside: {len(rejected)}")
    print("\\nOK")
'''
(pkg / 'starter.py').write_text(starter_doc + top + data + more + stub + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + data + more + answer + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Answer marker lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every label against one found another way, by walking through the output from
its end. tests/test_measurements.py holds the seeded property checks and the
measurement of what shipped. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "take-the-teacher-answer-after-the-last-marker"
version = "0.1.0"
description = "Read the label out of a teacher output: what follows the last marker, kept only when it is one of the labels, with every other output set aside and its reason: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')
