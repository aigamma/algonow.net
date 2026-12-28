"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/count-again-the-days-that-late-records-touch/python/src/late_records')
solution = (pkg / 'solution.py').read_text(encoding='utf-8')

def block(start, end):
    return solution[solution.index(start):solution.index(end)]

data = block('# A ticket: its name, the day it was written', 'def arrived_by(tickets, night):')
counting = block('def arrived_by(tickets, night):', 'def night_as_shipped(totals, store, last, night):')
assert '("t11", 4, 4, "web"), ("t12", 4, 4, "web"),' in data and 'if written == day:' in counting and 'ticket[2] <= night' in counting

top = 'import sys\n\nBACK = 2         # every night counts the day that has just ended, and this many days before it\n\n' + data + counting
starter_doc = '''"""Practice: change one behavior of the worked example.

Orbit's older store does not keep the day on which a ticket arrived, so a
job there cannot ask what arrived since its last run. The usual way out is
to count the last few days again every night. Change night_job so that it
counts the day that has just ended and the two days before it, and writes
each total over. As the file is written, it counts only the day that has
just ended, like the job that shipped.

Expected: counting the last 2 days again every night: 11 of 12 tickets are in a total
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: every night counts the day that has
just ended and the two days before it, and writes each total over.
Everything outside the marked region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def night_job(totals, store, last, night):
    """Your change goes here. As shipped: the day that has just ended is
    counted, once. Returns the days it counted."""
    totals[night] = count(store, night)
    return [night]


'''
answer = '''# --- answer begins ---
def night_job(totals, store, last, night):
    """The day that has just ended and the BACK days before it are counted
    again, and each total is written over. There is no day before day 1.
    Returns the days it counted."""
    counted = []
    for day in range(max(1, night - BACK), night + 1):
        totals[day] = count(store, day)
        counted.append(day)
    return counted
# --- answer ends ---


'''
rest = '''def run(tickets, nights):
    """The job on each of the given nights, on the store of that night.
    Returns the totals by day, and how many times a day was counted."""
    totals = {}
    counts = 0
    last = 0
    for night in nights:
        counts += len(night_job(totals, arrived_by(tickets, night), last, night))
        last = night
    return totals, counts


'''
main = '''if __name__ == "__main__":
    got = night_job({}, TICKETS, 4, 5)
    if got != [3, 4, 5]:
        print(f"NOT OK: night 5 counts the days 3, 4, and 5; got {got}")
        sys.exit(1)
    got = night_job({}, TICKETS, 1, 2)
    if got != [1, 2]:
        print(f"NOT OK: night 2 counts the days 1 and 2, since there is no day before day 1; "
              f"got {got}")
        sys.exit(1)
    totals = {1: 2, 3: 2, 4: 2}
    night_job(totals, TICKETS, 4, 5)
    if totals.get(3) != 3 or totals.get(4) != 2:
        print(f"NOT OK: a total is written over, so day 3 has 3 and day 4 has 2; got {totals}")
        sys.exit(1)
    if totals.get(1) != 2:
        print(f"NOT OK: a day that is further back keeps its total, so day 1 has 2; got {totals}")
        sys.exit(1)

    totals, counts = run(TICKETS, NIGHTS)
    print(f"counting the last {BACK} days again every night: {sum(totals.values())} of "
          f"{len(TICKETS)} tickets are in a total")
    print(f"a day was counted {counts} times")
    for name, written, arrived, source in TICKETS:
        if arrived - written > BACK:
            print(f"in no total: {name}, which was written on day {written} "
                  f"and arrived on day {arrived}")
    print("OK")
'''
(pkg / 'starter.py').write_text(starter_doc + top + stub + rest + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + answer + rest + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Late records lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
the totals against totals made another way. tests/test_measurements.py runs
the jobs on a seeded stream of sixty days. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "count-again-the-days-that-late-records-touch"
version = "0.1.0"
description = "A nightly job that counts again every day touched by records that arrived since its last run, and writes the total over: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')
