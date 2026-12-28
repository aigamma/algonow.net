"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/account-for-every-record-at-every-stage/python/src/record_ledger')
solution = (pkg / 'solution.py').read_text(encoding='utf-8')
data = solution[solution.index("RECORDS = ["):solution.index("def parse(records):")]
assert data.endswith('# a text has to have this many words\n\n\n'), repr(data[-60:])
stages = solution[solution.index("def parse(records):"):solution.index('STAGES = [("parse", parse)')]
assert stages.endswith('    return kept, dropped\n\n\n'), repr(stages[-40:])
ledger = solution[solution.index("def run(records, stages):"):solution.index("def shipped(records):")]
assert ledger.endswith('    return total\n\n\n'), repr(ledger[-40:])

top = '''import sys

'''
edits = '''# Three later versions of two tickets. A ticket that was edited after the
# export arrives again, with the same id and a higher version.
EDITS = [
    {"id": "r04", "product": "app", "text": "Dark mode does not stay on after a restart", "version": 2},
    {"id": "r14", "product": "web", "text": "Search finds nothing for my last name", "version": 2},
    {"id": "r04", "product": "app", "text": "Dark mode turns off after every restart", "version": 3},
]


'''
starter_doc = '''"""Practice: change one behavior of the worked example.

Last week a stage was added in front of the others, in a hurry. Some
tickets are edited after the export and arrive again with the same id and
a higher version, and the new stage keeps the newest version of each. It
does that with a dictionary, where a later version takes the place of an
earlier one, and it says nothing about the versions that it replaces. The
ledger of the worked example notices: 27 records came in, 24 were kept,
and none was dropped. Change newest so that it also returns every version
that it does not keep, with the reason "older version".

Hint: get asks a dictionary for a key and gives None when the key is not
there. The record that loses its place is either the one in the
dictionary or the one that just arrived.

Expected: newest gets 27 records, keeps 24, and drops 3 as older
versions, and every stage accounts for all that it got.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: the stage that keeps the newest
version says what it drops. Everything outside the marked region is the
practice starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def newest(records):
    """Your change goes here. As shipped the newest version of each
    ticket is kept, and nothing is said about the versions that it
    replaces."""
    latest = {}
    for record in records:
        before = latest.get(record["id"])
        if before is None or record.get("version", 1) > before.get("version", 1):
            latest[record["id"]] = record
    return list(latest.values()), []
'''
answer = '''# --- answer begins ---
def newest(records):
    """Keep the newest version of each ticket, where its first version
    stood. Every other version is dropped as an older version."""
    latest = {}
    dropped = []
    for record in records:
        before = latest.get(record["id"])
        if before is None:
            latest[record["id"]] = record
        elif record.get("version", 1) > before.get("version", 1):
            dropped.append((before, "older version"))
            latest[record["id"]] = record
        else:
            dropped.append((record, "older version"))
    return list(latest.values()), dropped
# --- answer ends ---
'''
main = '''

STAGES = [("newest", newest), ("parse", parse), ("filter", long_enough), ("dedupe", dedupe), ("join", join)]


''' + ledger + '''if __name__ == "__main__":
    tickets = RECORDS + EDITS
    kept, dropped = newest(tickets)
    problems = check([{"stage": "newest", "in": len(tickets), "kept": len(kept), "dropped": dropped}])
    if problems:
        print(f"NOT OK: the ledger does not add up; {problems[0]}")
        sys.exit(1)
    got = []
    for record, reason in dropped:
        got.append((record["id"], record.get("version", 1), reason))
    if got != [("r04", 1, "older version"), ("r14", 1, "older version"), ("r04", 2, "older version")]:
        print(f"NOT OK: the versions that lose their place are dropped, in the order in which they lose it; got {got!r}")
        sys.exit(1)
    got = []
    for record in kept[:5]:
        got.append((record["id"], record.get("version", 1)))
    if got != [("r01", 1), ("r02", 1), ("r03", 1), ("r04", 3), ("r05", 1)]:
        print(f"NOT OK: the newest version of a ticket stands where its first version stood; the first five are {got!r}")
        sys.exit(1)
    late = [{"id": "x", "text": "new", "version": 2}, {"id": "x", "text": "old", "version": 1}]
    kept_late, dropped_late = newest(late)
    got = [kept_late[0]["version"], len(dropped_late)]
    if dropped_late:
        got.append(dropped_late[0][0]["version"])
    if got != [2, 1, 1]:
        print(f"NOT OK: an older version that arrives late is the one that is dropped; kept version, drops, dropped version: {got!r}")
        sys.exit(1)

    written, ledger = run(tickets, STAGES)
    print(f"{len(RECORDS)} tickets and {len(EDITS)} later versions")
    print(f"\\n{'stage':<8}{'in':<5}{'kept':<6}{'dropped':<9}reason")
    for row in ledger:
        reasons = []
        for record, reason in row["dropped"]:
            if reason not in reasons:
                reasons.append(reason)
        print(f"{row['stage']:<8}{row['in']:<5}{row['kept']:<6}{len(row['dropped']):<9}{', '.join(reasons)}")
    problems = check(ledger)
    if problems:
        print("; ".join(problems))
    else:
        print("every stage accounts for all that it got")
    print(f"written: {len(written)} examples")
    print("\\nOK")
'''
(pkg / 'starter.py').write_text(starter_doc + top + data + edits + stages + stub + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + data + edits + stages + answer + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Record ledger lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
the ledger against one found another way, by following every record through
the stages on its own. tests/test_measurements.py holds the seeded property
checks and the measurement of what shipped. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "account-for-every-record-at-every-stage"
version = "0.1.0"
description = "Make every stage of a pipeline return what it drops with a reason, keep a ledger that has to add up, and count the drops by reason and by group: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')
