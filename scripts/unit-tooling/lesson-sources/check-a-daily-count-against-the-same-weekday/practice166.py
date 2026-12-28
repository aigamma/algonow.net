"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/check-a-daily-count-against-the-same-weekday/python/src/same_weekday')

top = '''import datetime
import statistics
import sys

START = "2026-01-05"          # the day of the first count, a Monday
NAMES = ("Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun")
LOW = 70                      # a day is off under this many in 100 of what is expected
HIGH = 140                    # and over this many in 100
WEEKS = 5                     # how many earlier days of the same weekday are looked at

# The file of the last Thursday was loaded twice.
COUNTS = [
    1128, 1087, 1036, 1000, 923, 386, 308,
    1136, 1100, 1067, 1024, 950, 371, 306,
    1142, 1048, 1019, 1015, 934, 382, 294,
    1147, 1065, 1041, 994, 964, 390, 308,
    1119, 1110, 1026, 1033, 959, 372, 305,
    582, 1087, 1071, 2062, 928, 380, 295,
]


def same_weekday(counts, day, weeks=WEEKS):
    """What to expect of a day: the median of the last days that have
    its weekday. None while there are too few of them."""
    if day < 7 * weeks:
        return None
    return statistics.median(counts[day - 7 * weeks:day:7])


'''
starter_doc = '''"""Practice: change one behavior of the worked example.

A count can be wrong the other way: a file that is loaded twice gives a
day twice its tickets, and every number that is made from that day is
wrong. As shipped, off looks for a count that is too low, and the last
Thursday, with 2062 tickets where 1015 are expected, goes through.
Change off so that a count over 140 in 100 of what is expected is off
as well. A day with nothing to expect is still not off.

Expected:   the check fires on 2026-02-09 Mon and 2026-02-12 Thu
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: a count is off when it is too low or
too high for its weekday.
Everything outside the marked region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def off(count, expected):
    """Your change goes here. As shipped: a count is off when it is
    under its share of what is expected."""
    return expected is not None and count * 100 < expected * LOW


'''
answer = '''# --- answer begins ---
def off(count, expected):
    """Whether a count is out of line with what is expected: under 70
    in 100 of it, or over 140 in 100. A day with nothing to expect is
    not off."""
    if expected is None:
        return False
    return count * 100 < expected * LOW or count * 100 > expected * HIGH
# --- answer ends ---


'''
main = '''def alerts(counts, expect):
    """The days on which a check fires, as places in the list."""
    found = []
    for day, count in enumerate(counts):
        if off(count, expect(counts, day)):
            found.append(day)
    return found


def named(day):
    """A day as its date and its weekday: 2026-02-09 Mon."""
    date = datetime.date.fromisoformat(START) + datetime.timedelta(days=day)
    return f"{date.isoformat()} {NAMES[date.weekday()]}"


if __name__ == "__main__":
    if not off(2062, 1015):
        print("NOT OK: a day has 2062 tickets where 1015 are expected, about twice as many, and "
              "off says that nothing is wrong; a count over 140 in 100 of what is expected is off")
        sys.exit(1)
    try:
        nothing = off(2000, None)
    except TypeError:
        print("NOT OK: for a day with nothing to expect off raised an error; and binds before "
              "or, so the test for None has to stand in front of both of the others")
        sys.exit(1)
    if nothing:
        print("NOT OK: a day with nothing to expect is off; a day without five earlier days of "
              "its weekday is not judged")
        sys.exit(1)
    if off(1400, 1000):
        print("NOT OK: a day with 1400 tickets where 1000 are expected is off; that is 140 in "
              "100 and not over it")
        sys.exit(1)
    if not off(1410, 1000):
        print("NOT OK: a day with 1410 tickets where 1000 are expected is not off; that is "
              "over 140 in 100 of it, and HIGH holds that limit")
        sys.exit(1)
    if not off(699, 1000) or off(700, 1000):
        print("NOT OK: a count that is too low has to stay off: 699 where 1000 are expected is "
              "off, and 700 is not")
        sys.exit(1)
    print(f"{'day':<16}{'count':>6}{'same weekday':>14}{'in 100':>8}  verdict")
    for day in range(len(COUNTS) - 7, len(COUNTS)):
        usual = same_weekday(COUNTS, day)
        word = "ALERT" if off(COUNTS[day], usual) else "-"
        print(f"{named(day):<16}{COUNTS[day]:>6}{usual:>14}{COUNTS[day] * 100 // usual:>8}  {word}")
    names = []
    for day in alerts(COUNTS, same_weekday):
        names.append(named(day))
    print(f"the check fires on {' and '.join(names)}")
    print("OK")
'''
(pkg / 'starter.py').write_bytes((starter_doc + top + stub + main).encode('utf-8'))
(pkg / 'practice_answer.py').write_bytes((answer_doc + top + answer + main).encode('utf-8'))
(pkg / '__init__.py').write_bytes(b'''"""Same weekday lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every function. tests/test_measurements.py runs the same functions on seeded
years of daily counts. Nothing else is needed.
"""
''')
for name in ('starter.py', 'practice_answer.py'):
    text = (pkg / name).read_text(encoding='utf-8')
    assert text.isascii(), name
    assert all(len(line) <= 100 for line in text.splitlines()), [line for line in text.splitlines() if len(line) > 100]
print('practice files written')
