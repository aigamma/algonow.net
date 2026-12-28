"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/refuse-a-request-that-would-wait-too-long/python/src/load_shedding')
solution = (pkg / 'solution.py').read_text(encoding='utf-8')
data = solution[solution.index("SERVICE = 2.0"):solution.index("def run_shipped(arrivals, service):")]
assert data.endswith('ARRIVALS = [0.0, 0.5, 1.0, 1.5, 2.0, 2.5, 3.0, 3.5, 4.0, 4.5, 5.0, 5.5]\n\n\n'), repr(data[-90:])

top = '''import sys

'''
starter_doc = '''"""Practice: change one behavior of the worked example.

A caller that is refused wants to know when to come back. As this file is
written, every refused caller is told to come back in one second, whatever
the line looks like. Change retry_after so that it gives the seconds after
which the request would be accepted.

Hint: a request is accepted when its wait for the replica is at most the
patience less the service time. The replica is free at free_at, so the
request has to arrive no earlier than free_at - (patience - service). The
answer is how far that moment lies after the arrival, and never less than 0.

Expected: request 4, which arrives at 1.5 while the replica is busy until
6.0, is told 1.5 seconds: at 3.0 it would be accepted.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: retry_after gives the seconds after
which a refused request would be accepted. Everything outside the marked
region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
'''
shared = '''def refused(arrivals, service, patience):
    """The requests that the worked example refuses: for each one its
    number, its arrival, and the moment until which the replica is busy."""
    out = []
    free_at = 0.0
    for place in range(len(arrivals)):
        arrive = arrivals[place]
        start = max(arrive, free_at)
        if start + service - arrive > patience:
            out.append((place + 1, arrive, free_at))
            continue
        free_at = start + service
    return out


'''
stub = '''def retry_after(arrive, free_at, service, patience):
    """Your change goes here. As shipped every caller is told one second."""
    return 1.0
'''
answer = '''# --- answer begins ---
def retry_after(arrive, free_at, service, patience):
    """The seconds after which a request that arrives now would be
    accepted: when the wait for the replica has come down to what the
    caller's patience allows. Never less than 0."""
    earliest = free_at - (patience - service)
    return max(earliest - arrive, 0.0)
# --- answer ends ---
'''
main = '''

if __name__ == "__main__":
    got = retry_after(1.5, 6.0, SERVICE, PATIENCE)
    if got != 1.5:
        print(f"NOT OK: request 4 arrives at 1.5 while the replica is busy until 6.0; a request is accepted when it waits at most {PATIENCE - SERVICE:.1f} seconds for the replica, which is from 3.0 on: come back in 1.5; got {got:.1f}")
        sys.exit(1)
    got = retry_after(0.0, 0.0, SERVICE, PATIENCE)
    if got != 0.0:
        print(f"NOT OK: a request that would be accepted now has nothing to wait for: 0.0, and never less; got {got:.1f}")
        sys.exit(1)

    print(f"{'request':>7}{'arrives':>9}{'busy until':>12}{'come back in':>14}")
    early = late = 0
    turned_away = refused(ARRIVALS, SERVICE, PATIENCE)
    for number, arrive, free_at in turned_away:
        wait = retry_after(arrive, free_at, SERVICE, PATIENCE)
        print(f"{number:>7}{arrive:>9.1f}{free_at:>12.1f}{wait:>14.1f}")
        if wait > 1.0:
            early += 1
        if wait < 1.0:
            late += 1
    print(f"\\ntold one second, {early} of the {len(turned_away)} would have come back too early, and {late} later than they had to")
    print("\\nOK")
'''
(pkg / 'starter.py').write_text(starter_doc + top + data + shared + stub + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + data + shared + answer + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Load shedding lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every run against one found another way, by stepping a clock and keeping the
line of waiting requests as a list. tests/test_measurements.py holds the
seeded property checks and the measurement of what shipped. Nothing else is
needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "refuse-a-request-that-would-wait-too-long"
version = "0.1.0"
description = "Look at the line when a request arrives and refuse it at once when its answer could not come while the caller waits: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')
