"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/finish-requests-in-flight-before-the-process-exits/python/src/drain_first')
solution = (pkg / 'solution.py').read_text(encoding='utf-8')

def segment(start, end):
    return solution[solution.index(start):solution.index(end)]

data = segment('# a request: (the second it arrives', 'def at_once(request, stop):')
assert data.count('GRACE = 30') == 1
cut = segment('def cut_off(outcomes):', 'if __name__ == "__main__":')

top = '''import sys

''' + data.rstrip('\n') + '''
NOTICE = 5      # the seconds that the balancer goes on sending after the signal


'''
starter_doc = '''"""Practice: change one behavior of the worked example.

The balancer does not learn at once that a process is draining. For a
few seconds after the signal it goes on sending requests there. As the
file is written, the process refuses them, and each one is an error
for a user. Change drained so that a request which arrives within
NOTICE seconds of the signal is taken and treated like a request in
flight: it may finish, as long as it ends within the grace, and the
grace still counts from the signal. From NOTICE seconds on, requests
are sent elsewhere. The notice is shorter than the grace.

Hint: leave out the branch that refuses. The two branches that are
left already say what happens to a request that was taken.

Expected: requests refused: 0; requests cut off: 1.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: a request that arrives while the
balancer still sends is taken and may finish. Everything outside the
marked region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def drained(request, stop, grace, notice):
    """Your change goes here. As shipped: no request is taken after the
    signal, although the balancer goes on sending for `notice` seconds."""
    arrives, takes = request
    if arrives >= stop + notice:
        return "sent elsewhere"
    if arrives >= stop:
        return "refused"
    if arrives + takes <= stop + grace:
        return "finished"
    return f"cut off at {stop + grace}"


'''
answer = '''# --- answer begins ---
def drained(request, stop, grace, notice):
    """What happens to a request when the process drains first. A request
    that arrives while the balancer still sends is taken; the grace counts
    from the signal for every request, and is longer than the notice."""
    arrives, takes = request
    if arrives >= stop + notice:
        return "sent elsewhere"
    if arrives + takes <= stop + grace:
        return "finished"
    return f"cut off at {stop + grace}"
# --- answer ends ---


'''
main = '''if __name__ == "__main__":
    got = drained((22, 6), 20, 30, 5)
    if got != "finished":
        print(f"NOT OK: a request that arrives 2 seconds after the signal is taken: 'finished'; got {got!r}")
        sys.exit(1)
    got = drained((25, 6), 20, 30, 5)
    if got != "sent elsewhere":
        print(f"NOT OK: at 5 seconds the balancer has stopped sending: 'sent elsewhere'; got {got!r}")
        sys.exit(1)
    got = drained((24, 40), 20, 30, 5)
    if got != "cut off at 50":
        print(f"NOT OK: the grace counts from the signal for every request: 'cut off at 50'; got {got!r}")
        sys.exit(1)

    print(f"{len(REQUESTS)} requests, a signal to stop at second {STOP}, {GRACE} seconds of grace,")
    print(f"and a balancer that goes on sending for {NOTICE} seconds\\n")
    print(f"{'arrives':<9}{'takes':<7}{'ends':<6}with a drain")
    outcomes = []
    for request in REQUESTS:
        arrives, takes = request
        outcomes.append(drained(request, STOP, GRACE, NOTICE))
        print(f"{arrives:<9}{takes:<7}{arrives + takes:<6}{outcomes[-1]}")
    print(f"\\nrequests refused: {outcomes.count('refused')}; requests cut off: {cut_off(outcomes)}")
    print("\\nOK")
'''
(pkg / 'starter.py').write_text(starter_doc + top + stub + cut + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + answer + cut + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Drain first lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every outcome against a process that is played second by second.
tests/test_measurements.py holds the seeded property checks and the measurement
of what shipped. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "finish-requests-in-flight-before-the-process-exits"
version = "0.1.0"
description = "Let a process that was told to stop finish the requests it is answering, within a period of grace, where it used to exit at once: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')
