"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/score-an-extraction-field-by-field/python/src/field_scores')
solution = (pkg / 'solution.py').read_text(encoding='utf-8')
expected = solution[solution.index("FIELDS = ["):solution.index("EXTRACTED = [")]
assert expected.endswith(']\n\n'), repr(expected[-20:])
extracted = solution[solution.index("EXTRACTED = ["):solution.index("def exact_shipped(expected, extracted):")]
assert extracted.count('"total": "1200.00"') == 1 and extracted.count('"total": "2310.50"') == 1
extracted = extracted.replace('"total": "1200.00"', '"total": "1,200.00"').replace('"total": "2310.50"', '"total": "2,310.50"').replace('"total": "86.40"', '"total": "86.4"')
worked = solution[solution.index("def by_field(expected, extracted, fields):"):solution.index("def totals(counts, made_up):")]
assert worked.count('            elif got[field] == want[field]:\n') == 1
counted = worked.replace('            elif got[field] == want[field]:\n', '            elif same(field, want[field], got[field]):\n')

top = '''import sys

'''
starter_doc = '''"""Practice: change one behavior of the worked example.

In this file two totals are written as the invoice prints them, with a
comma between the thousands, and one has lost its last zero: 1,200.00,
2,310.50, and 86.4. As the file is written, every field is compared as
text, so those three count as wrong though the amounts are right. Change
same so that a total is compared as a number.

Hint: take the commas out with replace, and compare float of one with
float of the other. A total that is no number at all makes float raise
ValueError: catch it, and call the value wrong.

Expected: the total is right in 5 records of 6, not in 2; the one that is
left is 754.00 where 745.00 was expected.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: same compares a total as a number.
Everything outside the marked region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def same(field, want, got):
    """Your change goes here. As shipped every field is compared as text."""
    return want == got
'''
answer = '''# --- answer begins ---
def same(field, want, got):
    """Whether an extracted value is the expected one. A total is compared
    as a number, so that a comma between the thousands or a zero that is
    left off does not make it wrong."""
    if field == "total":
        try:
            return float(got.replace(",", "")) == float(want.replace(",", ""))
        except ValueError:
            return False
    return want == got
# --- answer ends ---
'''
main = '''

if __name__ == "__main__":
    if not same("total", "1200.00", "1,200.00") or not same("total", "86.40", "86.4"):
        print("NOT OK: 1,200.00 is the amount 1200.00 with a comma between the thousands, and 86.4 is the amount 86.40: a total is compared as a number")
        sys.exit(1)
    if same("total", "745.00", "754.00"):
        print("NOT OK: 754.00 is not the amount 745.00: two totals are the same only when the numbers are")
        sys.exit(1)
    try:
        nothing = same("total", "745.00", "n/a")
    except ValueError:
        print("NOT OK: a total that is no number at all, such as n/a, is simply wrong: catch the ValueError that float raises")
        sys.exit(1)
    if nothing:
        print("NOT OK: a total that is no number at all, such as n/a, is wrong, not right")
        sys.exit(1)
    if not same("vendor", "Northwind", "Northwind") or same("currency", "EUR", "USD"):
        print("NOT OK: the other fields are still compared as text: Northwind is Northwind, and EUR is not USD")
        sys.exit(1)

    as_text = 0
    for place in range(len(EXPECTED)):
        if EXTRACTED[place]["total"] == EXPECTED[place]["total"]:
            as_text += 1
    counts, made_up = by_field(EXPECTED, EXTRACTED, FIELDS)
    print(f"the total, compared as text:    {as_text} right, {len(EXPECTED) - as_text} wrong")
    print(f"the total, compared as numbers: {counts['total']['right']} right, {counts['total']['wrong']} wrong")
    for place in range(len(EXPECTED)):
        want, got = EXPECTED[place]["total"], EXTRACTED[place]["total"]
        if not same("total", want, got):
            print(f"  record {place + 1}: {got} where {want} was expected")
    print("\\nOK")
'''
(pkg / 'starter.py').write_text(starter_doc + top + expected + extracted + stub + '\n\n' + counted.rstrip('\n') + '\n' + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + expected + extracted + answer + '\n\n' + counted.rstrip('\n') + '\n' + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Field scores lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every count against one found another way, from a flat list of every field of
every record. tests/test_measurements.py holds the seeded property checks and
the measurement of what shipped. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "score-an-extraction-field-by-field"
version = "0.1.0"
description = "Compare each field of an extracted record by itself and count right, wrong, missing, and made-up fields: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')
