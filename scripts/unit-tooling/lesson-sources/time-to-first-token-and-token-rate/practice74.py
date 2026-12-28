"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/time-to-first-token-and-token-rate/python/src/stream_timing')
solution = (pkg / 'solution.py').read_text(encoding='utf-8')
data = solution[solution.index("LIMIT_TOTAL = 8000"):solution.index("# Each request: its id")]
assert data.endswith('after the first chunk\n\n'), repr(data[-60:])
requests = solution[solution.index("# Each request: its id"):solution.index("def measure(sent, chunks):")]
assert requests.endswith(']\n\n\n'), repr(requests[-20:])
functions = solution[solution.index("def measure(sent, chunks):"):solution.index('if __name__ == "__main__":')]
assert functions.endswith('    return f"{milliseconds / 1000:.1f} s"\n\n\n'), repr(functions[-60:])

top = '''import sys

'''
limit = '''LIMIT_GAP = 3000        # the practice limit: milliseconds between two chunks

'''
starter_doc = '''"""Practice: change one behavior of the worked example.

One request of the worked example is quiet with the two measures and
still felt broken: r07 starts in 0.4 seconds and flows at 24 tokens a
second on average, but in the middle of it nothing arrives for more than
five seconds. An average over the whole stream does not show a pause.
The team adds a third measure: the longest time between two chunks that
follow each other. As this file is written, longest_gap measures nothing
and returns 0. Change it so that it returns the longest gap between two
neighboring chunks, in milliseconds, and 0 for fewer than two chunks.

Hint: range(1, len(chunks)) gives the place of every chunk but the first,
and chunks[place - 1] is the chunk before it.

Expected: r07 is stalled, with 5.2 seconds between two of its chunks, and
there are six alerts where the two measures gave five.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: the longest time between two chunks
that follow each other. Everything outside the marked region is the
practice starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def longest_gap(chunks):
    """Your change goes here. As shipped no gap is measured."""
    return 0
'''
answer = '''# --- answer begins ---
def longest_gap(chunks):
    """The longest time between two chunks that follow each other, in
    milliseconds; 0 for fewer than two chunks. The wait before the first
    chunk is not a gap: it is the time to the first token."""
    longest = 0
    for place in range(1, len(chunks)):
        gap = chunks[place][0] - chunks[place - 1][0]
        if gap > longest:
            longest = gap
    return longest
# --- answer ends ---
'''
rest = '''

def reasons_with_gap(first, rate, gap):
    """The reasons of the worked example, and "stalled" for a stream in
    which two chunks are further apart than the limit."""
    out = reasons(first, rate)
    if gap > LIMIT_GAP:
        out.append("stalled")
    return out


if __name__ == "__main__":
    got = longest_gap([(100, 1), (400, 1)])
    if got != 300:
        print(f"NOT OK: for two chunks the gap is the time between them, 300; got {got!r}")
        sys.exit(1)
    got = longest_gap([(100, 1), (900, 1), (1000, 1), (1300, 1)])
    if got != 800:
        print(f"NOT OK: the longest of three gaps is 800, and it is not the last one; got {got!r}")
        sys.exit(1)
    got = longest_gap([(5000, 1), (5200, 1)])
    if got != 200:
        print(f"NOT OK: the time before the first chunk is not a gap; got {got!r}")
        sys.exit(1)
    got = [longest_gap([(500, 1)]), longest_gap([])]
    if got != [0, 0]:
        print(f"NOT OK: fewer than two chunks have no gap, which is 0; got {got!r}")
        sys.exit(1)

    print(f"{len(REQUESTS)} requests; a stream is stalled when two of its chunks are more than {seconds(LIMIT_GAP)} apart")
    print(f"\\n{'request':<9}{'tokens a second':<17}{'longest gap':<13}{'with the two measures':<23}with the gap as well")
    alerts = []
    for name, sent, chunks in REQUESTS:
        first, rate, total, tokens = measure(sent, chunks)
        gap = longest_gap(chunks)
        before = reasons(first, rate)
        after = reasons_with_gap(first, rate, gap)
        if after:
            alerts.append(name)
        flow = "none"
        if rate is not None:
            flow = f"{rate:.1f}"
        print(f"{name:<9}{flow:<17}{seconds(gap):<13}{' and '.join(before) or 'quiet':<23}{' and '.join(after) or 'quiet'}")
    print(f"\\nalerts with the gap as well: {len(alerts)} ({' '.join(alerts)})")
    print("\\nOK")
'''
(pkg / 'starter.py').write_text(starter_doc + top + data + limit + requests + functions + stub + rest, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + data + limit + requests + functions + answer + rest, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Stream timing lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every measure against one found another way, from a stream spread out token
by token. tests/test_measurements.py holds the seeded property checks and the
measurement of what shipped. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "time-to-first-token-and-token-rate"
version = "0.1.0"
description = "Measure the time to the first token and the tokens a second of a streamed answer, each against its own limit, beside one total time: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')
