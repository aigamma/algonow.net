"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/cut-a-stalled-stream-with-an-idle-timeout/python/src/idle_timeout')
solution = (pkg / 'solution.py').read_text(encoding='utf-8')
def between(start, end):
    return solution[solution.index(start):solution.index(end)]
ended = between('def ended(before, idle, total):', 'def with_idle(times, done, total, idle):')
assert 'if before + idle <= total:' in ended

top = '''import sys

# four streams of a model that thinks before it writes: the seconds at which the chunks arrived, and
# whether the end marker came
STREAMS = {
    "quick": ([0.4, 0.6, 0.8], True),
    "thinks first": ([22.0, 22.4, 22.8, 23.2], True),
    "stalls after thinking": ([18.0, 18.5], False),
    "never starts": ([], False),
}
TOTAL = 120.0       # how long an answer may take, in seconds
IDLE = 5.0          # how long a stream may be silent between two chunks
FIRST = 30.0        # how long the first chunk may take


'''
starter_doc = '''"""Practice: change one behavior of the worked example.

This model thinks before it writes: its first chunk can take 20 seconds
and more, and after that the chunks come close together. As the file is
written, with_idle has one idle limit for every pause, the wait for the
first chunk included, so a stream that thinks for 22 seconds is cut as
stalled after 5. Change with_idle so that the first chunk has a limit of
its own, `first`, and the idle limit holds from the first chunk on.

Hint: keep the limit that holds right now in a name of its own. It
begins as first, and becomes idle once a chunk has come.

Expected: thinks first finishes at 23.2, and never starts is cut at 30.0.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: the first chunk has a limit of its
own, and the idle limit holds from the first chunk on. Everything outside
the marked region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def with_idle(times, done, total, idle, first):
    """Your change goes here. As shipped: one idle limit for every pause,
    the wait for the first chunk included. `first` is not used."""
    before = 0.0
    for time in times:
        how, stop = ended(before, idle, total)
        if time > stop:
            return how, stop
        before = time
    if done:
        return "finished", before
    return ended(before, idle, total)


'''
answer = '''# --- answer begins ---
def with_idle(times, done, total, idle, first):
    """How a stream ends, and after how long: the first chunk may take
    `first` seconds, and after it no pause may be longer than `idle`."""
    before = 0.0
    limit = first
    for time in times:
        how, stop = ended(before, limit, total)
        if time > stop:
            return how, stop
        before = time
        limit = idle
    if done:
        return "finished", before
    return ended(before, limit, total)
# --- answer ends ---


'''
main = '''if __name__ == "__main__":
    got = with_idle([22.0, 22.4], True, 120.0, 5.0, 30.0)
    if got != ("finished", 22.4):
        print(f"NOT OK: a first chunk after 22 seconds is within its limit of 30; got {got!r}")
        sys.exit(1)
    got = with_idle([], False, 120.0, 5.0, 30.0)
    if got != ("stalled", 30.0):
        print(f"NOT OK: with no chunk at all the wait ends at the limit for the first; got {got!r}")
        sys.exit(1)
    got = with_idle([2.0, 20.0], True, 120.0, 5.0, 30.0)
    if got != ("stalled", 7.0):
        print(f"NOT OK: from the first chunk on, the idle limit of 5 holds; got {got!r}")
        sys.exit(1)

    print(f"{len(STREAMS)} streams, an idle limit of {IDLE:.0f} seconds,",
          f"and {FIRST:.0f} seconds for the first chunk\\n")
    print(f"{'stream':<23}{'chunks':<8}by the rule")
    for name, (times, done) in STREAMS.items():
        how, when = with_idle(times, done, TOTAL, IDLE, FIRST)
        print(f"{name:<23}{len(times):<8}{how} at {when:.1f}")
    print("\\nOK")
'''
(pkg / 'starter.py').write_text(starter_doc + top + ended + stub + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + ended + answer + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Idle timeout lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every outcome against a client played second by second.
tests/test_measurements.py holds the measurement of what shipped on seeded
streams. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "cut-a-stalled-stream-with-an-idle-timeout"
version = "0.1.0"
description = "End the wait for a streamed answer when no chunk has come for a set time, beside the limit for the whole answer: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')
