"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/save-your-place-only-after-the-work-is-written/python/src/stream_place')
solution = (pkg / 'solution.py').read_text(encoding='utf-8')
size = solution[solution.index('SIZE = 4 '):solution.index('KILLED_AFTER = 7 ')]
assert size.count('\n') == 1 and 'events in a batch' in size

top = 'import sys\n\n' + size + '''
# The stream: an id and a text for every event.
EVENTS = []
for number in range(1, 17):
    EVENTS.append((f"e{number}", f"ticket {number}"))


'''
starter_doc = '''"""Practice: change one behavior of the worked example.

Another sink is a file that can only be appended to: here, a list of
events. With the rule, a job that is killed and started again writes some
events a second time, and in a list that is a second copy. Change write
so that an event whose id is already in the list is not appended again.
As the file is written, write appends every event it is handed.

Expected: 16 events are in the list, with 16 different ids
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: an append that is safe to repeat. An
event whose id is already in the list is not appended again. Everything
outside the marked region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def write(sink, batch):
    """Your change goes here. As shipped: every event is appended."""
    for key, text in batch:
        sink.append((key, text))


'''
answer = '''# --- answer begins ---
def write(sink, batch):
    """Append the events of a batch whose ids are not in the sink yet."""
    known = set()
    for key, text in sink:
        known.add(key)
    for key, text in batch:
        if key not in known:
            sink.append((key, text))
            known.add(key)
# --- answer ends ---


'''
main = '''if __name__ == "__main__":
    sink = []
    write(sink, EVENTS[0:4])
    write(sink, EVENTS[0:4])
    if len(sink) != 4:
        print(f"NOT OK: a batch that is written twice leaves each of its 4 events once; "
              f"got {len(sink)} events")
        sys.exit(1)
    sink = []
    write(sink, [("e1", "login fails"), ("e2", "login fails")])
    if len(sink) != 2:
        print(f"NOT OK: two events with the same text and different ids are both kept; "
              f"got {sink}")
        sys.exit(1)
    sink = []
    write(sink, [("e1", "first text"), ("e1", "second text")])
    write(sink, [("e1", "third text")])
    if sink != [("e1", "first text")]:
        print(f"NOT OK: an id that is already in the list is not appended again, whatever its "
              f"text; got {sink}")
        sys.exit(1)
    sink = []
    write(sink, EVENTS[0:4])
    write(sink, EVENTS[2:6])
    if sink != EVENTS[0:6]:
        print(f"NOT OK: a batch that is half new adds its new half, in order; got {len(sink)} "
              f"events")
        sys.exit(1)

    sink, place, handed = [], 0, 0
    write(sink, EVENTS[0:SIZE])        # the first run: a batch, and then its place
    place, handed = SIZE, SIZE
    write(sink, EVENTS[SIZE:SIZE + 2])     # two events of the next batch, and the job is killed
    handed += 2
    while place < len(EVENTS):         # the second run starts at the place that was saved
        batch = EVENTS[place:place + SIZE]
        write(sink, batch)
        handed += len(batch)
        place += SIZE
    ids = set()
    for key, text in sink:
        ids.add(key)
    print(f"batches of {SIZE}, a kill, and a new start: {handed} events were handed to write")
    print(f"{len(sink)} events are in the list, with {len(ids)} different ids")
    print("OK")
'''
(pkg / 'starter.py').write_text(starter_doc + top + stub + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + answer + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Stream place lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
the functions against ones made another way. tests/test_measurements.py kills
and restarts both jobs on seeded streams. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "save-your-place-only-after-the-work-is-written"
version = "0.1.0"
description = "A stream reader that writes a batch first and saves its place after it, so that a job that is killed repeats work and never skips it: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')
