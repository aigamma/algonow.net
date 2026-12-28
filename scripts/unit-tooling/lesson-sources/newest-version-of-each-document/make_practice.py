import pathlib
pkg = pathlib.Path('scenarios/newest-version-of-each-document/python/src/newest_version')
solution = (pkg / 'solution.py').read_text(encoding='utf-8')
shared = solution[solution.index("# Every version of every document"):solution.index("def newest_as_text(")]
assert shared.endswith("    return best\n\n\n")

starter_doc = '''"""Practice: change one behavior of the worked example.

A new version of a policy is written before it is in force. The refund
policy 1.10 starts on January 1, 2027, and today is December 25, 2026: until
then the assistant has to answer from version 1.9. Write newest_in_force:
like newest, and a version counts only when its date is not after today. A
document that has no version in force yet is left out.

Hint: FROM[(entry["doc"], entry["version"])] is the date from which a
version is in force. The dates are written year, month, day, with two digits
for the month and the day, so comparing them as text gives the right order.
Collect the entries whose date is not after today, and hand them to newest.

Expected: refunds 1.9, shipping 2.1 (in force from today), privacy 10, and
warranty 1.2. gift-cards has no version in force, and is left out.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import sys

'''
answer_doc = '''"""Answer to the practice variation: newest_in_force counts only the versions
that are in force today. Everything outside the marked region is the practice
starter, unchanged. Run alone: python practice_answer.py
"""
import sys

'''
dates = '''TODAY = "2026-12-25"
# The date from which each version is in force, by document and version.
FROM = {
    ("refunds", "1.8"): "2025-03-01",
    ("refunds", "1.9"): "2026-02-01",
    ("refunds", "1.10"): "2027-01-01",
    ("shipping", "2.0"): "2025-06-01",
    ("shipping", "2.1"): "2026-12-25",
    ("privacy", "9"): "2024-05-01",
    ("privacy", "10"): "2026-05-25",
    ("warranty", "1.2"): "2026-01-01",
    ("warranty", "1.2.1"): "2026-12-31",
    ("gift-cards", "1.0"): "2027-02-01",
}


'''
stub = '''def newest_in_force(docs, dates, today):
    """Your change goes here. As shipped it is the worked example's newest,
    which does not look at the dates."""
    return newest(docs)
'''
answer = '''# --- answer begins ---
def newest_in_force(docs, dates, today):
    """For each document, the entry with the highest version among those
    that are in force today. A document with none is left out."""
    current = []
    for entry in docs:
        if dates[(entry["doc"], entry["version"])] <= today:
            current.append(entry)
    return newest(current)
# --- answer ends ---
'''
main = '''if __name__ == "__main__":
    in_force = newest_in_force(DOCS, FROM, TODAY)
    if "refunds" not in in_force or in_force["refunds"]["version"] != "1.9":
        got = in_force["refunds"]["version"] if "refunds" in in_force else "no version"
        print(f"NOT OK: refunds 1.10 starts on 2027-01-01, so on {TODAY} the version in force is 1.9; got {got}")
        print("Collect the entries whose date is not after today, and hand them to newest.")
        sys.exit(1)
    if "shipping" not in in_force or in_force["shipping"]["version"] != "2.1":
        got = in_force["shipping"]["version"] if "shipping" in in_force else "no version"
        print(f"NOT OK: shipping 2.1 starts on {TODAY}, which is today, so it is in force; got {got}")
        sys.exit(1)
    if "gift-cards" in in_force:
        print(f"NOT OK: gift-cards has no version in force before 2027-02-01, and is left out; got {in_force['gift-cards']['version']}")
        sys.exit(1)
    versions = {}
    for name, entry in in_force.items():
        versions[name] = entry["version"]
    if versions != {"refunds": "1.9", "shipping": "2.1", "privacy": "10", "warranty": "1.2"}:
        print(f"NOT OK: the versions in force are refunds 1.9, shipping 2.1, privacy 10, and warranty 1.2; got {versions}")
        sys.exit(1)

    latest = newest(DOCS)
    print(f"{'document':<12}{'newest':<8}{'in force on ' + TODAY}")
    for name, entry in latest.items():
        if name in in_force:
            print(f"{name:<12}{entry['version']:<8}{in_force[name]['version']}")
        else:
            print(f"{name:<12}{entry['version']:<8}none: it starts on {FROM[(name, entry['version'])]}")
    print(f"refunds, in force: {in_force['refunds']['text']}")
    print("\\nOK")
'''
(pkg / 'starter.py').write_text(starter_doc + shared + dates + stub + "\n\n" + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + shared + dates + answer + "\n\n" + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Newest version lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every choice of a newest version against one made another way.
tests/test_measurements.py holds the seeded property checks and the
measurement of what shipped. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parents[1] / 'pyproject.toml').write_text('''[project]
name = "newest-version-of-each-document"
version = "0.1.0"
description = "Keep the newest version of each document by comparing versions as tuples of whole numbers and not as text: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('practice files written')
