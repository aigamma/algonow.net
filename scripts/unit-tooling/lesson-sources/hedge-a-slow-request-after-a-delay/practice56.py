"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/hedge-a-slow-request-after-a-delay/python/src/hedged_requests')
solution = (pkg / 'solution.py').read_text(encoding='utf-8')
calls = solution[solution.index("CALLS = ["):solution.index("def percentile(values, p):")]
assert calls.endswith(']\n\n\n'), repr(calls[-20:])
waited = solution[solution.index("def waited(first, second, delay):"):solution.index("def replies(calls, wait, limit):")]
assert waited.endswith('    return min(first, delay + second)\n\n\n'), repr(waited[-60:])

top = '''import sys

DELAY = 0.44            # the 90th percentile of the first attempts, from the worked example

'''
starter_doc = '''"""Practice: change one behavior of the worked example.

The worked example asks a second replica when the first one has not
answered after a delay, and takes the answer that comes first. As this file
is written, both attempts then run to their end, and the one that lost is
paid for in full. Change work so that both attempts are stopped at the
moment of the reply.

Hint: the reply comes after waited(first, second, delay) seconds. The first
attempt has run that long. The second one was sent `delay` seconds in, so
it has run for the reply minus the delay.

Expected: the twenty calls cost 8.69 replica seconds, not 14.66.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: work stops both attempts at the moment
of the reply. Everything outside the marked region is the practice starter,
unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def work(first, second, delay):
    """Your change goes here. As shipped both attempts run to their end."""
    if first <= delay:
        return first
    return first + second
'''
answer = '''# --- answer begins ---
def work(first, second, delay):
    """The replica seconds that one call costs when both attempts are
    stopped at the moment of the reply."""
    if first <= delay:
        return first
    reply = waited(first, second, delay)
    return reply + (reply - delay)
# --- answer ends ---
'''
main = '''

def total_work(calls, delay):
    """The replica seconds that all the calls cost together."""
    total = 0.0
    for first, second in calls:
        total += work(first, second, delay)
    return total


if __name__ == "__main__":
    got = work(2.40, 0.34, DELAY)
    if round(got, 2) != 1.12:
        print(f"NOT OK: call 7 is answered after 0.78 seconds by the second attempt, which ran for 0.34; the first one is stopped there, so the call costs 1.12 replica seconds; got {got:.2f}")
        sys.exit(1)
    got = work(0.60, 0.50, DELAY)
    if round(got, 2) != 0.76:
        print(f"NOT OK: a first attempt that answers after 0.60 seconds wins; the second one was sent after 0.44 and is stopped 0.16 later, so the call costs 0.76; got {got:.2f}")
        sys.exit(1)
    got = work(0.31, 0.36, DELAY)
    if round(got, 2) != 0.31:
        print(f"NOT OK: a call that is answered before the delay has one attempt, and costs its 0.31 seconds; got {got:.2f}")
        sys.exit(1)

    print(f"{'call':>4}{'first':>8}{'second':>8}{'reply':>8}   replica seconds")
    full = 0.0
    single = 0.0
    for place in range(len(CALLS)):
        first, second = CALLS[place]
        single += first
        full += first
        if first > DELAY:
            full += second
            print(f"{place + 1:>4}{first:>8.2f}{second:>8.2f}{waited(first, second, DELAY):>8.2f}   {work(first, second, DELAY):.2f}, not {first + second:.2f}")
    print(f"\\n{len(CALLS)} calls cost {total_work(CALLS, DELAY):.2f} replica seconds with the losing attempt stopped, and {full:.2f} with both run to their end")
    print(f"one attempt for each call, and no second one, costs {single:.2f}")
    print("\\nOK")
'''
(pkg / 'starter.py').write_text(starter_doc + top + calls + waited + stub + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + calls + waited + answer + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Hedged requests lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every reply against one found another way, by walking the events of a call in
the order of the clock. tests/test_measurements.py holds the seeded property
checks and the measurement of what shipped. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "hedge-a-slow-request-after-a-delay"
version = "0.1.0"
description = "Ask a second replica when the first one has not answered after a delay, and take the answer that comes first: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')
