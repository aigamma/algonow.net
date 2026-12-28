"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/give-the-slot-back-when-a-call-fails/python/src/slot_back')

top = '''import sys

LIMIT = 3
REQUESTS = ["r01", "r02", "r03", "r04", "r05", "r06", "r07", "r08", "r09", "r10"]
# the calls that fail, and how; the stand-in below reads this
FAILS = {"r02": "timeout", "r05": "reset", "r07": "timeout"}


def model(request):
    """A stand-in for the call to the model: it answers, or it raises."""
    kind = FAILS.get(request)
    if kind == "timeout":
        raise TimeoutError(f"{request}: no answer in time")
    if kind == "reset":
        raise ConnectionError(f"{request}: the connection was closed")
    return f"answer to {request}"


'''
starter_doc = '''"""Practice: change one behavior of the worked example.

Orbit wants to know how many calls ran out of time. Many timeouts mean
that the backend is in trouble, where a refused request only means that
the gateway is full. Change handle so that it counts every call that ends
with TimeoutError in store["timeouts"]. The error must still reach the
caller, a call that fails in another way must not be counted, and the
slot must still be given back every time.

Expected: answered 7, failed 3, refused 0; 2 of the failed calls ran out of time
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: a call that ends with TimeoutError
is counted, and the error goes on to the caller. Everything outside the
marked region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def handle(store, request, call):
    """Your change goes here. As shipped: the slot is given back in
    finally, and no timeout is counted. None when no slot is free."""
    if store["taken"] >= store["limit"]:
        return None
    store["taken"] += 1
    try:
        return call(request)
    finally:
        store["taken"] -= 1


'''
answer = '''# --- answer begins ---
def handle(store, request, call):
    """The slot is given back in finally, and a call that ends with
    TimeoutError is counted before the error goes on. None when no slot
    is free."""
    if store["taken"] >= store["limit"]:
        return None
    store["taken"] += 1
    try:
        return call(request)
    except TimeoutError:
        store["timeouts"] += 1
        raise
    finally:
        store["taken"] -= 1
# --- answer ends ---


'''
main = '''def serve(requests, call, limit):
    """Send the requests through, one after another. How many were
    answered, failed, and refused, and the store at the end."""
    store = {"limit": limit, "taken": 0, "timeouts": 0}
    counts = {"answered": 0, "failed": 0, "refused": 0}
    for request in requests:
        outcome = "answered"
        try:
            if handle(store, request, call) is None:
                outcome = "refused"
        except (TimeoutError, ConnectionError):
            outcome = "failed"
        counts[outcome] += 1
    return counts, store


if __name__ == "__main__":
    counts, store = serve(REQUESTS, model, LIMIT)
    if store["timeouts"] != 2:
        print(f"NOT OK: two calls ran out of time; {store['timeouts']} were counted")
        sys.exit(1)
    if counts["failed"] != 3:
        print(f"NOT OK: the error must still reach the caller; {counts['failed']} of 3 arrived")
        sys.exit(1)
    if store["taken"] != 0:
        print(f"NOT OK: every slot must be given back; {store['taken']} still taken at the end")
        sys.exit(1)

    print(f"answered {counts['answered']}, failed {counts['failed']}, refused {counts['refused']}; "
          f"{store['timeouts']} of the failed calls ran out of time")
    print(f"slots taken at the end: {store['taken']}")
    print("OK")
'''
(pkg / 'starter.py').write_text(starter_doc + top + stub + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + answer + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Slot back lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every function. tests/test_measurements.py runs the same functions on 6,000
seeded requests whose calls overlap. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "give-the-slot-back-when-a-call-fails"
version = "0.1.0"
description = "A limit on the calls in flight, with the slot taken before try and given back in finally, beside a version that loses a slot with every failed call: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')
