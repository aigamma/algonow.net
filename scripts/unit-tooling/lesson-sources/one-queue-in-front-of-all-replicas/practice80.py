"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/one-queue-in-front-of-all-replicas/python/src/one_queue')
solution = (pkg / 'solution.py').read_text(encoding='utf-8')
head = solution[solution.index("# (the second a request arrives"):solution.index("def serve(requests, replicas, choose):")]
assert head.endswith('    return min(range(len(free_at)), key=lambda replica: free_at[replica])\n\n\n'), repr(head[-60:])
tail = solution[solution.index("def waits(served):"):solution.index('if __name__ == "__main__":')]
assert tail.endswith('    return f"replica {replica}, waits {wait}"\n\n\n'), repr(tail[-60:])

top = '''import sys

# When each replica is ready, in seconds. The third one is started when the
# load rises, and it needs twelve seconds to load the model.
READY_AT = [0, 0, 12]

'''
starter_doc = '''"""Practice: change one behavior of the worked example.

The worked example takes it that every replica is free from the second
0. Orbit starts a third replica when the load rises, and a new replica
needs twelve seconds to load the model. So the worked example hands the
third request, at the second 4, to a replica that is not there yet. In
this file serve takes a list, ready_at, with the second at which each
replica is ready. As the file is written, serve does not look at those
seconds. Change it so that no replica starts work before it is ready.

Hint: free_at can start as a copy of ready_at. list(ready_at) makes a new
list with the same numbers.

Expected: the third request goes to replica 1 and waits a second, the
new replica takes its first request at the second 12, and the longest
wait is 7 seconds where it was 5.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: a replica is free from the second at
which it is ready. Everything outside the marked region is the practice
starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def serve(requests, ready_at, choose):
    """Your change goes here. As shipped every replica is taken to be free
    from the second 0, whenever it is ready."""
    free_at = [0] * len(ready_at)
    served = []
    for turn, (arrives, needs) in enumerate(requests):
        replica = choose(turn, free_at)
        start = max(arrives, free_at[replica])
        free_at[replica] = start + needs
        served.append((replica, start - arrives))
    return served
'''
answer = '''# --- answer begins ---
def serve(requests, ready_at, choose):
    """Give each request, in the order of arrival, to the replica that
    `choose` names. ready_at is the second at which each replica is
    ready: no replica starts work before that. Returns a (replica, wait)
    for each request. The list that is handed in is not changed."""
    free_at = list(ready_at)
    served = []
    for turn, (arrives, needs) in enumerate(requests):
        replica = choose(turn, free_at)
        start = max(arrives, free_at[replica])
        free_at[replica] = start + needs
        served.append((replica, start - arrives))
    return served
# --- answer ends ---
'''
main = '''

''' + tail + '''if __name__ == "__main__":
    queued = serve(REQUESTS, READY_AT, first_free)
    got = queued[2]
    if got != (1, 1):
        print(f"NOT OK: at the second 4 the new replica is not ready, so the third request goes to replica 1 and waits a second; got {got!r}")
        sys.exit(1)
    if READY_AT != [0, 0, 12]:
        print(f"NOT OK: the list that is handed in must not be changed: it holds when the replicas are ready; got {READY_AT!r}")
        sys.exit(1)
    got = serve(REQUESTS, [12, 0, 0], first_free)[0]
    if got != (1, 0):
        print(f"NOT OK: the replicas keep their numbers: when replica 0 is the new one, the first request goes to replica 1; got {got!r}")
        sys.exit(1)

    before = serve(REQUESTS, [0, 0, 0], first_free)
    print(f"{len(REQUESTS)} requests, {len(READY_AT)} replicas that are ready at the seconds {READY_AT}")
    print(f"\\n{'request':<9}{'arrives':<9}{'needs':<7}{'all ready from the start':<26}the third ready at 12")
    for number, (arrives, needs) in enumerate(REQUESTS):
        print(f"{number + 1:<9}{arrives:<9}{needs:<7}{told(before[number]):<26}{told(queued[number])}")
    print(f"\\n{'':<26}{'mean wait':<11}longest wait")
    for name, served in [("all ready from the start", before), ("the third ready at 12", queued)]:
        all_waits = waits(served)
        print(f"{name:<26}{sum(all_waits) / len(all_waits):<11.2f}{max(all_waits)}")
    print("\\nOK")
'''
(pkg / 'starter.py').write_text(starter_doc + top + head + stub + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + head + answer + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""One queue lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every replica and every wait against a queue written another way, which is
driven by a clock. tests/test_measurements.py holds the seeded property checks
and the measurement of what shipped. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "one-queue-in-front-of-all-replicas"
version = "0.1.0"
description = "Hold requests in one queue in front of all replicas, so that a request goes to the replica that is free first: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')
