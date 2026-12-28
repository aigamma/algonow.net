"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/one-call-for-identical-requests-in-flight/python/src/single_flight')
solution = (pkg / 'solution.py').read_text(encoding='utf-8')
data = solution[solution.index("DURATION = 3.0"):solution.index("def serve_shipped(requests, duration):")]
assert data.endswith('    (3.4, "refund policy"), (3.6, "opening hours"), (4.2, "opening hours"), (5.0, "refund policy"),\n]\n\n\n'), repr(data[-80:])

top = '''import sys

TTL = 60.0          # the seconds for which an answer in the cache may be used

'''
later = '''LATER = [           # the same two prompts, one and two minutes on
    (61.0, "refund policy"), (62.5, "opening hours"), (64.3, "refund policy"), (64.8, "refund policy"), (66.0, "opening hours"), (130.0, "opening hours"),
]


'''
starter_doc = '''"""Practice: change one behavior of the worked example.

An answer does not stay true for ever: the refund policy changes, and the
cache still gives the old one. The team lets an answer in the cache be
used for sixty seconds from the moment its call is done. As this file is
written, fresh says that every answer in the cache is fresh, whatever its
age. Change it so that an answer is fresh for TTL seconds, and no longer.

Hint: the age of an answer is the time of the request minus the time at
which the call was done. An answer whose age is exactly TTL may still be
used.

Expected: the eighteen requests need 5 model calls, where an answer that
never grows old needs 2.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: an answer in the cache is fresh for
TTL seconds from the moment its call was done. Everything outside the
marked region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def fresh(done, arrival, ttl):
    """Your change goes here. As shipped, an answer that is in the cache is
    fresh whatever its age."""
    return True
'''
answer = '''# --- answer begins ---
def fresh(done, arrival, ttl):
    """Whether an answer whose call was done at `done` may still be used
    by a request that arrives at `arrival`."""
    return arrival - done <= ttl
# --- answer ends ---
'''
main = '''

def serve(requests, duration, ttl):
    """One call for identical requests in flight, as in the worked example,
    with an answer in the cache that may be used only while it is fresh."""
    ready = {}          # prompt -> the time at which its last call is done
    calls = 0
    answers = []
    for arrival, prompt in requests:
        if prompt in ready and ready[prompt] > arrival:
            answers.append(("wait", ready[prompt]))
        elif prompt in ready and fresh(ready[prompt], arrival, ttl):
            answers.append(("cache", arrival))
        else:
            calls += 1
            ready[prompt] = arrival + duration
            answers.append(("call", ready[prompt]))
    return calls, answers


if __name__ == "__main__":
    got = fresh(3.0, 70.0, TTL)
    if got is not False:
        print(f"NOT OK: an answer that was done at 3.0 is 67 seconds old at 70.0, which is more than {TTL}: not fresh; got {got}")
        sys.exit(1)
    got = fresh(3.0, 40.0, TTL)
    if got is not True:
        print(f"NOT OK: an answer that was done at 3.0 is 37 seconds old at 40.0, which is less than {TTL}: fresh; got {got}")
        sys.exit(1)
    got = fresh(3.0, 63.0, TTL)
    if got is not True:
        print(f"NOT OK: an answer that is exactly {TTL} seconds old may still be used; got {got}")
        sys.exit(1)
    got = fresh(50.0, 70.0, 10.0)
    if got is not False:
        print(f"NOT OK: the time to live is the one that is handed in: after 20 seconds an answer with 10 seconds to live is not fresh; got {got}")
        sys.exit(1)

    requests = REQUESTS + LATER
    calls, answers = serve(requests, DURATION, TTL)
    print(f"{len(requests)} requests over {requests[-1][0]:.0f} seconds; an answer in the cache may be used for {TTL:.0f} seconds")
    for (arrival, prompt), (how, at) in zip(requests[len(REQUESTS):], answers[len(REQUESTS):]):
        print(f"{arrival:<7}{prompt:<16}{how}, answered {round(at, 1)}")
    print(f"model calls: {calls}")
    print("\\nOK")
'''
(pkg / 'starter.py').write_text(starter_doc + top + data + later + stub + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + data + later + answer + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Single flight lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every count of calls and every answer against the same found another way, one
prompt at a time. tests/test_measurements.py holds the seeded property checks
and the measurement of what shipped. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "one-call-for-identical-requests-in-flight"
version = "0.1.0"
description = "Let a request whose answer is already being worked on wait for that model call and start none, so that a burst of identical requests costs one call: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')
