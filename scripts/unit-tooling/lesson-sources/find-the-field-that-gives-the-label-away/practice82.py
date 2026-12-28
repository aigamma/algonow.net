"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/find-the-field-that-gives-the-label-away/python/src/label_leak')
solution = (pkg / 'solution.py').read_text(encoding='utf-8')
head = solution[solution.index('LABEL = "escalated"'):solution.index("def fields_shipped(records):")]
assert head.endswith('    return sorted(rows, key=lambda row: (-row[1], row[0]))\n\n\n'), repr(head[-80:])

top = '''import sys

'''
starter_doc = '''"""Practice: change one behavior of the worked example.

The check of the worked example compares values. The field incident_id
holds another id in every ticket that has one, so no value is ever seen
twice, and the field does no better than the fallback: 5 of 8. But it is
filled only for tickets that were escalated. Whether it is filled gives
the label away. In this file, presence is meant to hand back the same
records with one field turned into True, for a value that is there, or
False, for an empty text or None. As the file is written, it hands the
records back as they are. Change it. The records that are handed in must
stay as they are.

Hint: dict(record) makes a new dictionary with the same keys and values.
A value is there when it is not None and not an empty text. The number 0
is a value.

Expected: as filled or empty, incident_id gets 8 of 8 right.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: the same records with one field
turned into filled or empty. Everything outside the marked region is the
practice starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def presence(records, field):
    """Your change goes here. As shipped the records are handed back as
    they are."""
    return records
'''
answer = '''# --- answer begins ---
def presence(records, field):
    """New records in which `field` is True when a value is there, and
    False for an empty text or None. Every other field is as it was, and
    the records that are handed in are not changed."""
    out = []
    for record in records:
        copy = dict(record)
        copy[field] = record[field] is not None and record[field] != ""
        out.append(copy)
    return out
# --- answer ends ---
'''
main = '''

if __name__ == "__main__":
    fit = RECORDS[0::2]
    held = RECORDS[1::2]
    fallback = majority(labels_of(fit))
    marked = presence(fit, "incident_id")
    as_filled = right(rule_from(marked, "incident_id"), presence(held, "incident_id"), "incident_id", fallback)
    if as_filled != 8:
        print(f"NOT OK: as filled or empty, incident_id is right for all 8 of the tickets that are held back; got {as_filled!r}")
        sys.exit(1)
    got = RECORDS[2]["incident_id"]
    if got != "i-311":
        print(f"NOT OK: the records that are handed in stay as they are: the third ticket has the incident i-311; got {got!r}")
        sys.exit(1)
    got = presence([{"refund": 0, "escalated": "no"}, {"refund": None, "escalated": "no"}], "refund")
    if [got[0]["refund"], got[1]["refund"]] != [True, False]:
        print(f"NOT OK: the number 0 is a value, and None is not; got {[got[0]['refund'], got[1]['refund']]!r}")
        sys.exit(1)

    by_value = right(rule_from(fit, "incident_id"), held, "incident_id", fallback)
    print(f"{len(RECORDS)} tickets: {len(fit)} to make each rule, and {len(held)} held back to score it")
    print(f"\\n{'incident_id':<17}{'values':<8}right on its own")
    print(f"{'by its value':<17}{len(rule_from(fit, 'incident_id')):<8}{by_value} of {len(held)}")
    print(f"{'filled or empty':<17}{len(rule_from(marked, 'incident_id')):<8}{as_filled} of {len(held)}, above the limit: read how this field is made")
    print("\\nOK")
'''
(pkg / 'starter.py').write_text(starter_doc + top + head + stub + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + head + answer + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Label leak lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every rule and every count against ones made another way, with a Counter.
tests/test_measurements.py holds the seeded property checks and the
measurement of what shipped. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "find-the-field-that-gives-the-label-away"
version = "0.1.0"
description = "Ask of every field how well it predicts the label on its own, before any training, to find a field that gives the label away: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')
