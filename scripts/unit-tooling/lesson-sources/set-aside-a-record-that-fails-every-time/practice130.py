"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/set-aside-a-record-that-fails-every-time/python/src/set_aside')
solution = (pkg / 'solution.py').read_text(encoding='utf-8')

def block(start, end):
    return solution[solution.index(start):solution.index(end)]

# The supervisor of the worked example, with what it hands on to the work under another name.
supervisor = block('def supervise(run, tickets, blips, most):', 'def at(tickets, place):').replace('blips', 'world')
assert 'except Exception as problem:' in supervisor and supervisor.rstrip().endswith('return store, log') and 'blips' not in supervisor
# The rule of the worked example, as the function that the practice file ships.
rule = block('def by_the_rule(tickets, store, blips):', 'def supervise(run, tickets, blips, most):')
body = rule[rule.index('    place = store["place"]'):].replace('blips', 'world')
assert body.rstrip().endswith('store["place"] = place') and 'store["tries"][name] = tries + 1' in body

top = '''import sys

LIMIT = 3         # a ticket is tried this many times, and then set aside
MOST = 20         # the supervisor starts at most this many runs

TICKETS = [
    ("t1", "12.50"), ("t2", "8.00"), ("t3", "40.00"), ("t4", "19.99"),
    ("t5", "5.00"), ("t6", "7.25"), ("t7", "60.00"), ("t8", "n/a"),
]
DOWN = 7          # for the first 7 tries the store of rows cannot be reached


def handle(ticket, world):
    """The work on one ticket: its amount as a number. While the store of
    rows cannot be reached, the work fails for every ticket."""
    name, amount = ticket
    if world["down"] > 0:
        world["down"] -= 1
        raise ConnectionError
    return float(amount)


'''
starter_doc = '''"""Practice: change one behavior of the worked example.

For a while the store of rows cannot be reached, and the work fails for
every ticket. As the file is written, each of those tries is counted
against the ticket that happens to be at the place. After three tries a
good ticket is set aside, and then the next one. Change run_once so that
a try that ends with ConnectionError is not counted.

Expected: set aside: t8 after 3 tries
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: a try that ends with ConnectionError
is not counted, and the error is sent on, so that the run ends there.
Everything outside the marked region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def run_once(tickets, store, world):
    """Your change goes here. As shipped: the rule of the worked example,
    which counts every try, whatever made it fail."""
''' + body.rstrip('\n') + '''


'''
answer = '''# --- answer begins ---
def run_once(tickets, store, world):
    """One run of the rule. A try that ends because the store of rows
    cannot be reached says nothing about the ticket: it is not counted."""
    place = store["place"]
    while place < len(tickets):
        name = tickets[place][0]
        tries = store["tries"].get(name, 0)
        if tries >= LIMIT:
            store["aside"][name] = tries
        else:
            store["tries"][name] = tries + 1
            try:
                store["rows"][name] = handle(tickets[place], world)
            except ConnectionError:
                store["tries"][name] = tries
                raise
        place += 1
        store["place"] = place
# --- answer ends ---


'''
main = '''if __name__ == "__main__":
    store, log = supervise(run_once, TICKETS, {"down": DOWN}, MOST)
    aside = ", ".join(store["aside"])
    if "t8" not in store["aside"]:
        print(f"NOT OK: a ticket that fails every time is still set aside; set aside: {aside}")
        sys.exit(1)
    if len(store["rows"]) + len(store["aside"]) != len(TICKETS):
        print(f"NOT OK: every ticket is written or set aside; written: {len(store['rows'])}, "
              f"set aside: {len(store['aside'])}, of {len(TICKETS)}")
        sys.exit(1)
    if list(store["aside"]) != ["t8"]:
        print(f"NOT OK: an outage must not set a good ticket aside; set aside: {aside}")
        sys.exit(1)
    print(f"{len(log)} runs, {len(store['rows'])} of {len(TICKETS)} tickets written")
    for name, tries in store["aside"].items():
        print(f"set aside: {name} after {tries} tries")
    print("OK")
'''
(pkg / 'starter.py').write_text(starter_doc + top + supervisor + stub + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + supervisor + answer + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Set aside lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every function. tests/test_measurements.py runs the same functions on a seeded
stream of 5,000 tickets and counts what is written and what is set aside.
Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "set-aside-a-record-that-fails-every-time"
version = "0.1.0"
description = "A count of tries that is written before the work, and a record that is set aside after three, so that one record cannot stop a stream: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')
