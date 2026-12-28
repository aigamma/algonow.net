"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/partition-events-by-the-utc-day/python/src/utc_days')
solution = (pkg / 'solution.py').read_text(encoding='utf-8')
data = solution[solution.index("EVENTS = ["):solution.index("def day_shipped(stamp):")]
assert data.endswith('    ("e12", "2026-03-05T00:10:00+01:00"),\n]\n\n\n'), repr(data[-60:])
moment = solution[solution.index("def moment(stamp):"):solution.index("def partition(events):")]
assert moment.endswith('    return parsed.astimezone(timezone.utc), None\n\n\n'), repr(moment[-60:])

top = '''import sys
from datetime import datetime, timedelta, timezone

OFFICE = 9          # the office in Tokyo is nine hours ahead of UTC, all year

'''
starter_doc = '''"""Practice: change one behavior of the worked example.

The office in Tokyo reads the daily file in the morning, and for it a day
runs from its own midnight to its own midnight, nine hours ahead of UTC.
The moments stay as they are: only the clock on which the day is read
changes. As this file is written, day_at gives the day in UTC, whatever the
hours are. Change it so that it gives the day on a clock that is that
many hours ahead of UTC.

Hint: timedelta(hours=9) is a length of time, timezone(...) makes a clock
with that offset from it, and astimezone moves a moment onto a clock.

Expected: the ten events with a moment fall into two days in Tokyo, six on
the fourth of March and four on the fifth.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: the day of a moment on a clock that
is a number of hours ahead of UTC. Everything outside the marked region is
the practice starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def day_at(when, hours):
    """Your change goes here. As shipped the day is the one in UTC,
    whatever the hours are."""
    return when.date().isoformat()
'''
answer = '''# --- answer begins ---
def day_at(when, hours):
    """The day of a moment on a clock that is `hours` ahead of UTC."""
    clock = timezone(timedelta(hours=hours))
    return when.astimezone(clock).date().isoformat()
# --- answer ends ---
'''
main = '''

def partition_at(events, hours):
    """The ids of the events of each day on a clock that is `hours` ahead
    of UTC, in the order of time. Events without a moment are left out."""
    found = {}
    for event_id, stamp in events:
        when, reason = moment(stamp)
        if when is not None:
            found.setdefault(day_at(when, hours), []).append((when, event_id))
    days = {}
    for day in sorted(found):
        days[day] = []
        for when, event_id in sorted(found[day]):
            days[day].append(event_id)
    return days


if __name__ == "__main__":
    late = datetime(2026, 3, 3, 23, 5, tzinfo=timezone.utc)
    got = day_at(late, 9)
    if got != "2026-03-04":
        print(f"NOT OK: 23:05 in UTC on the third is 08:05 on the fourth, nine hours ahead; got {got}")
        sys.exit(1)
    got = day_at(datetime(2026, 3, 4, 2, 0, tzinfo=timezone.utc), -5)
    if got != "2026-03-03":
        print(f"NOT OK: 02:00 in UTC on the fourth is 21:00 on the third, five hours behind; got {got}")
        sys.exit(1)
    got = day_at(late, 0)
    if got != "2026-03-03":
        print(f"NOT OK: with no hours ahead, the day is the one in UTC; got {got}")
        sys.exit(1)
    got = day_at(datetime(2026, 3, 3, 18, 45, tzinfo=timezone.utc), 5.5)
    if got != "2026-03-04":
        print(f"NOT OK: 18:45 in UTC on the third is 00:15 on the fourth, five and a half hours ahead; got {got}")
        sys.exit(1)

    days = partition_at(EVENTS, OFFICE)
    print(f"the day on a clock that is {OFFICE} hours ahead of UTC")
    for day, ids in days.items():
        print(f"  {day:<12}{' '.join(ids)}")
    print(f"days: {len(days)}")
    print("\\nOK")
'''
(pkg / 'starter.py').write_text(starter_doc + top + data + moment + stub + main, encoding='utf-8', newline='\n')
(pkg / 'practice_answer.py').write_text(answer_doc + top + data + moment + answer + main, encoding='utf-8', newline='\n')
(pkg / '__init__.py').write_text('''"""UTC day lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every day against one found another way, by counting seconds from a fixed
date without any clock. tests/test_measurements.py holds the seeded property
checks and the measurement of what shipped. Nothing else is needed.
"""
''', encoding='utf-8', newline='\n')
(pkg.parent.parent / 'pyproject.toml').write_text('''[project]
name = "partition-events-by-the-utc-day"
version = "0.1.0"
description = "Read each timestamp as a moment and take its day in UTC, so that the file of a day holds the events of that day wherever they were stamped: a worked Python example, standard library only"
requires-python = ">=3.11"
dependencies = []

# The lesson needs none of this: copy solution.py (or starter.py) anywhere and
# run it with python. The behind-the-scenes checks run from this directory:
#   PYTHONPATH=src python -m unittest discover -s tests -p "test_*.py"
''', encoding='utf-8', newline='\n')
print('written: starter.py, practice_answer.py, __init__.py, pyproject.toml')
