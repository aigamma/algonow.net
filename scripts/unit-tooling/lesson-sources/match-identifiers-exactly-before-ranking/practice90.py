"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/match-identifiers-exactly-before-ranking/python/src/exact_ids')
solution = (pkg / 'solution.py').read_text(encoding='utf-8')
rest = solution[solution.index('def identifiers(text):'):solution.index('if __name__ == "__main__":')]
assert rest.endswith('    return " and ".join(words)\n\n\n'), repr(rest[-60:])

top = '''import sys

CHUNKS = [
    "Order 88132 was delivered on Monday.",
    "Order 88123 has left the warehouse and arrives in 2 days.",
    "Orders are delivered within 14 days.",
    "Order 88123 holds 3 items.",
]
QUERY = "Where is order 88123?"
SCORES = [0.86, 0.84, 0.80, 0.75]   # the similarity of every chunk to the query
K = 2               # the number of chunks that are handed to the model
ENDS = ".,:;?!()"   # punctuation that can stand at the ends of a token


'''
starter_doc = '''"""Practice: change one behavior of the worked example.

An order number has no letter in it, so the worked example does not see
it as an identifier, and a customer who asks for order 88123 gets the
chunk about order 88132 first. Change is_identifier so that a token
with five digits or more is an identifier too. A plain number, such as
14 in 14 days or the year 2024, stays a plain number, and so does a
version such as 4.0.12, which has only four digits.

Hint: count the digits in a number, in place of the True and False for
the digit. The count can then be compared with 5.

Expected: the query holds the identifier 88123, and the chunks 2 and 4
are handed over in place of the chunks 1 and 2.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: a token with five digits or more
is an identifier too. Everything outside the marked region is the
practice starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def is_identifier(token):
    """Your change goes here. As shipped: a digit and a letter."""
    digit = False
    letter = False
    for sign in token:
        if sign.isdigit():
            digit = True
        if sign.isalpha():
            letter = True
    return digit and letter
'''
answer = '''# --- answer begins ---
def is_identifier(token):
    """Whether a token is an identifier: a digit and a letter, like
    E-4012, or five digits or more, like an order number."""
    digits = 0
    letter = False
    for sign in token:
        if sign.isdigit():
            digits += 1
        if sign.isalpha():
            letter = True
    return (digits > 0 and letter) or digits >= 5
# --- answer ends ---
'''
main = '''if __name__ == "__main__":
    got = is_identifier("88123")
    if got is not True:
        print(f"NOT OK: 88123 has five digits, so it is an identifier; got {got!r}")
        sys.exit(1)
    got = [is_identifier("14"), is_identifier("2024")]
    if got != [False, False]:
        print(f"NOT OK: 14 and 2024 are plain numbers, with fewer than five digits; got {got!r}")
        sys.exit(1)
    got = is_identifier("4.0.12")
    if got is not False:
        print(f"NOT OK: 4.0.12 has six signs and only four digits, and the digits are counted; got {got!r}")
        sys.exit(1)

    wanted = " ".join(sorted(identifiers(QUERY)))
    print(f"query: {QUERY}")
    print(f"identifiers in the query: {wanted}")
    print(f"as shipped, the {K} most similar: chunks {told(by_similarity(SCORES, K))}")
    print(f"by the rule, the {K} most similar that hold {wanted}: chunks {told(by_identifier(QUERY, CHUNKS, SCORES, K))}")
    print("\\nOK")
'''
(pkg / 'starter.py').write_text(starter_doc + top + stub + '\n\n' + rest + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + answer + '\n\n' + rest + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Exact identifiers lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
the identifiers and every ranking against ones made another way.
tests/test_measurements.py holds the seeded property checks and the measurement
of what shipped. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "match-identifiers-exactly-before-ranking"
version = "0.1.0"
description = "Keep only the chunks that hold every identifier of a query, and rank those by similarity, so that a look-alike error code does not answer for the one that was asked: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')
