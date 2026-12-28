import pathlib
pkg = pathlib.Path('scenarios/gold-labels-win-over-teacher-labels/python/src/gold_first')
p = pkg / 'solution.py'
solution = p.read_text(encoding='utf-8')
old = 'note = "   the gold label was replaced"'
if old in solution:
    solution = solution.replace(old, 'note = "   as shipped, the gold label was replaced"')
    p.write_text(solution, encoding='utf-8', newline='\n')
data = solution[solution.index("TEACHER = {"):solution.index("def merged_shipped(")]
rule = solution[solution.index("def merged(gold, teacher):"):solution.index("def disagreements(")]
assert data.endswith('"t11": "chargeback"}\n\n\n') and rule.endswith("    return labels\n\n\n")

starter_doc = '''"""Practice: change one behavior of the worked example.

Some of the tickets with a gold label are kept for evaluation: the model is
scored on them, so it must never train on them. Write training_table: the
merged labels, without the tickets that are held out.

Hint: loop over the items of merged(gold, teacher), and skip a ticket with
continue when it is in held_out. With `in`, a set answers whether a value
is in it.

Expected: with t05 and t07 held out, the table has 9 tickets, and t09 still
has its gold label.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import sys

'''
answer_doc = '''"""Answer to the practice variation: training_table is the merge without the
tickets that are held out for evaluation. Everything outside the marked
region is the practice starter, unchanged. Run alone: python practice_answer.py
"""
import sys

'''
held = 'HELD_OUT = {"t05", "t07"}       # a set: the tickets that the model is scored on\n\n\n'
stub = '''def training_table(gold, teacher, held_out):
    """Your change goes here. As shipped no ticket is left out."""
    return merged(gold, teacher)
'''
answer = '''# --- answer begins ---
def training_table(gold, teacher, held_out):
    """The merged labels, without the tickets that are held out."""
    table = {}
    for ticket, entry in merged(gold, teacher).items():
        if ticket in held_out:
            continue
        table[ticket] = entry
    return table
# --- answer ends ---
'''
main = '''def listed(tickets):
    """Tickets in order as text, or the word none."""
    return " ".join(sorted(tickets)) or "none"


if __name__ == "__main__":
    table = training_table(GOLD, TEACHER, HELD_OUT)
    inside = []
    for ticket in HELD_OUT:
        if ticket in table:
            inside.append(ticket)
    if inside:
        print(f"NOT OK: t05 and t07 are held out for evaluation, and must not be in the table; in it: {listed(inside)}")
        sys.exit(1)
    if listed(table) != "t01 t02 t03 t04 t06 t08 t09 t10 t11":
        print(f"NOT OK: the other 9 tickets are all in the table; got: {listed(table)}")
        sys.exit(1)
    if (table["t09"], table["t11"], table["t01"]) != (("refund", "gold"), ("chargeback", "gold"), ("refund", "teacher")):
        print(f"NOT OK: a ticket that is not held out has the label and the source of the merge; got for t09, t11, and t01: {table['t09']}, {table['t11']}, {table['t01']}")
        sys.exit(1)
    if (len(GOLD), len(TEACHER), training_table(GOLD, TEACHER, set())) != (5, 10, merged(GOLD, TEACHER)):
        print(f"NOT OK: the labels that came in are left as they were, and with nothing held out the table is the whole merge; gold has {len(GOLD)} labels, the teacher {len(TEACHER)}")
        sys.exit(1)

    from_gold = 0
    for label, source in table.values():
        if source == "gold":
            from_gold += 1
    print(f"held out for evaluation: {listed(HELD_OUT)}")
    print(f"the training table: {len(table)} tickets, {from_gold} with a gold label and {len(table) - from_gold} with the teacher's")
    print(f"t09 is in it with the label {table['t09'][0]}, from {table['t09'][1]}")
    print("\\nOK")
'''
(pkg / 'starter.py').write_text(starter_doc + data + held + rule + stub + "\n\n" + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + data + held + rule + answer + "\n\n" + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Gold labels first lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
both merges against the rule stated ticket by ticket. tests/test_measurements.py
holds the seeded property checks and the measurement of what shipped. Nothing
else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parents[1] / 'pyproject.toml').write_text('''[project]
name = "gold-labels-win-over-teacher-labels"
version = "0.1.0"
description = "Merge gold labels and teacher labels so that the gold label wins and every label keeps its source: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('practice files written')
