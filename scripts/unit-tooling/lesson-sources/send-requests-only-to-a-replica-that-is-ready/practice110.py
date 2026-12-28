"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/send-requests-only-to-a-replica-that-is-ready/python/src/ready_not_alive')
solution = (pkg / 'solution.py').read_text(encoding='utf-8')
assert 'def ready(times, second):' in solution

top = '''import sys

LIMIT = 120         # seconds that a process may take to become ready
EVERY = 30          # the supervisor looks at a replica every 30 seconds
GIVE_UP = 600       # the seconds after which the demonstration stops
LOADS = [20, 45, 90, 200]       # how long four models take to load


'''
rest = '''def start(load, every, give_up):
    """A replica whose model takes `load` seconds to load, looked at by
    the supervisor every `every` seconds. Returns the second at which it
    is ready and how often it was restarted; None for the second when it
    is not ready after `give_up` seconds."""
    restarts = 0
    since = 0           # the second at which its process last came up
    for second in range(every, give_up + 1, every):
        waited = second - since
        is_ready = waited >= load
        if is_ready:
            return since + load, restarts
        if verdict(True, is_ready, waited) == "restart":
            restarts += 1
            since = second
    return None, restarts


'''
starter_doc = '''"""Practice: change one behavior of the worked example.

The supervisor restarts replicas, and the one that shipped asked the
wrong question too: it restarted every replica that was not ready. A
model that takes 45 seconds to load was restarted after 30, began to
load again, and was restarted again: it never became ready. Change
verdict so that a replica is restarted when its process does not run,
or when it has been alive for more than LIMIT seconds without becoming
ready, and is left alone otherwise.

Expected: a model that loads in 45 seconds is ready at second 45, with
0 restarts.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: a replica is restarted when its
process does not run, or when it has been alive for more than LIMIT
seconds without becoming ready. Everything outside the marked region is
the practice starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def verdict(is_alive, is_ready, waited):
    """Your change goes here. As shipped: a replica that is not ready is
    restarted."""
    if not is_ready:
        return "restart"
    return "leave"


'''
answer = '''# --- answer begins ---
def verdict(is_alive, is_ready, waited):
    """What the supervisor does with a replica whose process came up
    `waited` seconds ago: "restart" when the process does not run, or
    when it is not ready after more than LIMIT seconds; "leave" otherwise."""
    if not is_alive:
        return "restart"
    if not is_ready and waited > LIMIT:
        return "restart"
    return "leave"
# --- answer ends ---


'''
main = '''if __name__ == "__main__":
    got = verdict(True, False, 20)
    if got != "leave":
        print(f"NOT OK: alive for 20 seconds and still loading: leave; got {got!r}")
        sys.exit(1)
    got = verdict(False, False, 20)
    if got != "restart":
        print(f"NOT OK: a process that does not run: restart; got {got!r}")
        sys.exit(1)
    got = verdict(True, False, 130)
    if got != "restart":
        print(f"NOT OK: alive for 130 seconds and not ready, past the limit: restart; got {got!r}")
        sys.exit(1)
    got = verdict(True, True, 500)
    if got != "leave":
        print(f"NOT OK: a replica that is ready, however long it took: leave; got {got!r}")
        sys.exit(1)
    got = verdict(True, False, LIMIT)
    if got != "leave":
        print(f"NOT OK: at exactly the limit there is still time: leave; got {got!r}")
        sys.exit(1)

    print(f"the supervisor looks every {EVERY} seconds; the limit is {LIMIT} seconds\\n")
    for load in LOADS:
        second, restarts = start(load, EVERY, GIVE_UP)
        if second is None:
            print(f"a model that loads in {load} seconds: not ready after {GIVE_UP} seconds,",
                  f"{restarts} restarts")
        else:
            print(f"a model that loads in {load} seconds: ready at second {second},",
                  f"{restarts} restarts")
    print("\\nOK")
'''
(pkg / 'starter.py').write_text(starter_doc + top + stub + rest + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + answer + rest + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Ready, not alive: the lesson package.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every count against one made another way. tests/test_measurements.py holds the
measurement on seeded rolling restarts, routed and paced by either question.
Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "send-requests-only-to-a-replica-that-is-ready"
version = "0.1.0"
description = "Ask a replica two questions, whether it is alive and whether it is ready, and send requests only to the ones that are ready: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')
