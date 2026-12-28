"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/split-by-time-so-evaluation-is-the-future/python/src/time_split')
solution = (pkg / 'solution.py').read_text(encoding='utf-8')
day_of = solution[solution.index("def day_of(ticket):"):solution.index("def split_shipped(tickets, share, seed):")]
by_time = solution[solution.index("def split_by_time(tickets, cutoff):"):solution.index("def from_the_past(train, evaluation):")]
ids = solution[solution.index("def ids(tickets):"):solution.index("def report(train, evaluation):")]
for part in (day_of, by_time, ids):
    assert part.endswith("\n\n\n"), repr(part[-40:])

data = '''import sys
from datetime import date

SHARE = 0.75            # the part of the tickets that goes to training, about

RUN = [
    {"id": "p01", "day": "2026-04-06"},
    {"id": "p02", "day": "2026-04-06"},
    {"id": "p03", "day": "2026-04-06"},
    {"id": "p04", "day": "2026-04-07"},
    {"id": "p05", "day": "2026-04-07"},
    {"id": "p06", "day": "2026-04-07"},
    {"id": "p07", "day": "2026-04-08"},
    {"id": "p08", "day": "2026-04-08"},
    {"id": "p09", "day": "2026-04-09"},
    {"id": "p10", "day": "2026-04-09"},
    {"id": "p11", "day": "2026-04-10"},
    {"id": "p12", "day": "2026-04-10"},
]


'''
starter_doc = '''"""Practice: change one behavior of the worked example.

The worked example was told the day on which evaluation starts. Find that
day from a share instead. Write cutoff_for: about `share` of the tickets,
the oldest ones, are for training, and evaluation starts on the day of the
first ticket after them. A day is never cut in two, so training may get a
few tickets fewer than the share says.

Hint: sort the tickets by day and id, as split_by_time does. The ticket at
the place round(len(tickets) * share) is the first one after the training
part: return its day, as the text the tickets have. When that place is 0 or
past the last ticket, one side would be empty: raise ValueError.

Expected: with a share of 0.75, evaluation starts on 2026-04-09.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: cutoff_for finds the day on which
evaluation starts from a share. Everything outside the marked region is the
practice starter, unchanged. Run alone: python practice_answer.py
"""
'''
stub = '''def cutoff_for(tickets, share):
    """Your change goes here. As shipped the day of the first ticket in the list comes back."""
    return tickets[0]["day"]
'''
answer = '''# --- answer begins ---
def cutoff_for(tickets, share):
    """The day on which evaluation starts when about `share` of the tickets,
    the oldest ones, are for training: the day of the first ticket after
    them. A day is never cut in two, so training may get fewer."""
    ordered = sorted(tickets, key=lambda each: (day_of(each), each["id"]))
    place = round(len(ordered) * share)
    if not 0 < place < len(ordered):
        raise ValueError(f"a share of {share} of {len(ordered)} tickets leaves one side with no ticket")
    return ordered[place]["day"]
# --- answer ends ---
'''
main = '''if __name__ == "__main__":
    cutoff = cutoff_for(RUN, SHARE)
    if cutoff != "2026-04-09":
        print(f"NOT OK: three quarters of 12 tickets are 9, and the ticket after them, p10, is of 2026-04-09: evaluation starts on that day, as text; got: {cutoff!r}")
        sys.exit(1)
    half = cutoff_for(RUN, 0.5)
    if half != "2026-04-08":
        print(f"NOT OK: with a share of 0.5, six tickets are for training and the ticket after them, p07, is of 2026-04-08; got: {half!r}")
        sys.exit(1)
    backwards = cutoff_for(list(reversed(RUN)), SHARE)
    if backwards != "2026-04-09":
        print(f"NOT OK: the order of the list must not matter: with the same tickets newest first, evaluation still starts on 2026-04-09; got: {backwards!r}")
        sys.exit(1)
    for share in (1.0, 0.0):
        try:
            answer = cutoff_for(RUN, share)
        except ValueError:
            continue
        except IndexError:
            answer = "an IndexError"
        print(f"NOT OK: a share of {share} leaves one side with no ticket, so there is no day to return: raise ValueError; got: {answer!r}")
        sys.exit(1)

    train, evaluation = split_by_time(RUN, cutoff)
    print(f"evaluation starts on {cutoff}")
    print(f"  train       {ids(train)}")
    print(f"  evaluation  {ids(evaluation)}")
    print(f"a share of {SHARE} of {len(RUN)} tickets is {round(len(RUN) * SHARE)}, and training has {len(train)}: a day is never cut in two")
    print(f"with a share of 0.5, evaluation starts on {half}")
    print("\\nOK")
'''
(pkg / 'starter.py').write_text(starter_doc + data + day_of + by_time + ids + stub + "\n\n" + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + data + day_of + by_time + ids + answer + "\n\n" + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""Split by time lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every split against one made another way, without the date type.
tests/test_measurements.py holds the seeded property checks and the measurement
of what shipped. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parents[1] / 'pyproject.toml').write_text('''[project]
name = "split-by-time-so-evaluation-is-the-future"
version = "0.1.0"
description = "Split tickets at a day, so that the evaluation set is the future of the training set: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('practice files written')
