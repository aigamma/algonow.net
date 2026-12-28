"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/grade-the-last-number-of-a-reply/python/src/last_number')
solution = (pkg / 'solution.py').read_text(encoding='utf-8')

def segment(start, end):
    return solution[solution.index(start):solution.index(end)]

numbers = segment('def number_of(word):', 'def by_last_number(gold, reply):')
shipped = segment('def by_last_number(gold, reply):', 'if __name__ == "__main__":')

top = '''import math
import sys

# a case: (the gold answer, the reply, True when a person marked the reply as right)
CASES = [
    ("66.6667", "Two thirds, so 66.7 percent.", True),
    ("1199.88", "About 1,200 euros a year.", True),
    ("3.14159", "The ratio is 3.14.", True),
    ("100", "With the fee it comes to 105.", False),
    ("0.3333", "One third, so 0.333.", True),
    ("250", "250 for the plan and 25 for tax: 275.", False),
    ("48", "Four dozen is 48.", True),
]
TOLERANCE = 0.01    # how far a reply may be from the gold answer: one in a hundred


'''
starter_doc = '''"""Practice: change one behavior of the worked example.

Replies round: 66.7 where the gold answer is 66.6667. As the file is
written, by_last_number asks for the gold answer exactly, so every
rounded reply is marked wrong. Change by_last_number so that a reply
counts as right when its last number is within TOLERANCE of the gold
answer, as a share of the larger of the two: within one in a hundred.

Hint: math.isclose(one, other, rel_tol=TOLERANCE) asks just that.

Expected: 7 of 7 grades are the ones that a person gave.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: a reply within one in a hundred of
the gold answer counts as right. Everything outside the marked region is
the practice starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = shipped.replace('''    """Right when the last number of the reply is the gold answer."""
''', '''    """Your change goes here. As shipped: right when the last number of
    the reply is the gold answer exactly."""
''')
assert stub != shipped
answer = '''# --- answer begins ---
def by_last_number(gold, reply):
    """Right when the last number of the reply is within TOLERANCE of the
    gold answer, as a share of the larger of the two."""
    number = last_number(reply)
    return number is not None and math.isclose(number, float(gold), rel_tol=TOLERANCE)
# --- answer ends ---


'''
main = '''if __name__ == "__main__":
    got = by_last_number("3.14159", "The ratio is 3.14.")
    if got is not True:
        print(f"NOT OK: 3.14 is 3.14159 rounded, and within one in a hundred of it: True; got {got!r}")
        sys.exit(1)
    got = by_last_number("1199.88", "About 1,200 euros a year.")
    if got is not True:
        print(f"NOT OK: 1,200 is within one in a hundred of 1199.88: True; got {got!r}")
        sys.exit(1)
    got = by_last_number("100", "With the fee it comes to 105.")
    if got is not False:
        print(f"NOT OK: 105 is five in a hundred away from 100: False; got {got!r}")
        sys.exit(1)

    word = {True: "right", False: "wrong"}
    print(f"{len(CASES)} replies; within {TOLERANCE:.0%} of the gold answer counts as right\\n")
    print(f"{'gold':<9}{'by the rule':<13}{'a person':<10}reply")
    agree = 0
    for gold, reply, right in CASES:
        ruled = by_last_number(gold, reply)
        print(f"{gold:<9}{word[ruled]:<13}{word[right]:<10}{reply}")
        agree += ruled == right
    print(f"\\n{agree} of {len(CASES)} grades are the ones that a person gave")
    print("\\nOK")
'''
(pkg / 'starter.py').write_text(starter_doc + top + numbers + stub + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + numbers + answer + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Last number lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every number and every grade against one made another way.
tests/test_measurements.py holds the seeded property checks and the measurement
of what shipped. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "grade-the-last-number-of-a-reply"
version = "0.1.0"
description = "Grade a reply by its last number, read as a number, where a search for the gold answer anywhere in the text marked wrong replies as right: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')
