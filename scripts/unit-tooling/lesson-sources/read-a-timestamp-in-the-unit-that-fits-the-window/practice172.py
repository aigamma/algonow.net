"""Run with the lesson tree (the scratch mirror, or the repository) as the working directory."""
import pathlib
pkg = pathlib.Path('scenarios/read-a-timestamp-in-the-unit-that-fits-the-window/python/src/stamp_units')

top = '''import sys

START = 1704067200  # 2024-01-01 00:00 UTC, the launch of the product
END = 1767398400  # 2026-01-03 00:00 UTC, the end of the last day of the batch
UNITS = (("seconds", 1), ("milliseconds", 1000), ("microseconds", 1000000))

EVENTS = [    # id, source, the stamp as it was written
    (1, "api", 1767225600.5),
    (2, "web", 1767225660000),
    (3, "export", 1767225720000000),
    (4, "api", 1767229200.25),
    (5, "web", 1767232800123),
    (6, "web", 0),
    (7, "export", 1767312000000000),
    (8, "api", 1767315600),
    (9, "web", 1767319200456),
    (10, "api", 1767322800000),
]


def in_window(stamp, start=START, end=END):
    """The stamp in seconds, read in the one unit that puts it inside
    the window, with the name of that unit. A stamp that no unit puts
    there, or more than one, is refused."""
    fits = []
    for unit, per_second in UNITS:
        seconds = stamp / per_second
        if start <= seconds < end:
            fits.append((seconds, unit))
    if len(fits) != 1:
        raise ValueError(f"no single unit puts {stamp} between {start} and {end}")
    return fits[0]


'''
starter_doc = '''"""Practice: change one behavior of the worked example.

The api wrote its stamps in seconds and, after an upgrade, in
milliseconds. The rule reads both, since it reads the unit from each
stamp. But somebody should hear that a source changed its unit. As
shipped, units_of keeps one unit for each source, that of its last
stamp, so the change does not show. Change units_of so that it gives,
for each source, a list of every unit that the source wrote: each unit
once, in the order in which the units first came. seen.setdefault(source,
[]) gives the list that is kept under a source, and puts an empty one
there first when there is none.

Expected:   1 source writes more than one unit: api
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
'''
answer_doc = '''"""Answer to the practice variation: for each source a list of the units
that it wrote, each once, in the order in which they first came.
Everything outside the marked region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
'''
stub = '''def units_of(events):
    """Your change goes here. As shipped: one unit for each source, the
    unit of its last stamp."""
    seen = {}
    for number, source, stamp in events:
        try:
            seconds, unit = in_window(stamp)
        except ValueError:
            continue
        seen[source] = unit
    return seen


'''
answer = '''# --- answer begins ---
def units_of(events):
    """For each source a list of the units that it wrote, each once, in
    the order in which they first came. A stamp that is refused has no
    unit, and a source without a unit has no entry."""
    seen = {}
    for number, source, stamp in events:
        try:
            seconds, unit = in_window(stamp)
        except ValueError:
            continue
        if unit not in seen.setdefault(source, []):
            seen[source].append(unit)
    return seen
# --- answer ends ---


'''
main = '''if __name__ == "__main__":
    got = units_of([(1, "api", 1767225600), (2, "api", 1767225600000)])
    if got != {"api": ["seconds", "milliseconds"]}:
        print(f"NOT OK: a source with a stamp in seconds and then one in milliseconds has {got}; "
              "both units belong in its list, in that order")
        sys.exit(1)
    got = units_of([(1, "api", 1767225600), (2, "api", 1767225600000), (3, "api", 1767225601)])
    if got != {"api": ["seconds", "milliseconds"]}:
        print(f"NOT OK: a source with stamps in seconds, milliseconds and seconds has {got}; "
              "a unit that came before is not put into the list again")
        sys.exit(1)
    got = units_of([(1, "probe", 0), (2, "web", 1767225600000)])
    if got != {"web": ["milliseconds"]}:
        print(f"NOT OK: a source whose only stamp is refused, beside one in milliseconds, gives "
              f"{got}; a source without a unit has no entry")
        sys.exit(1)
    found = units_of(EVENTS)
    mixed = []
    for source in found:
        print(f"{source}: {', '.join(found[source])}")
        if len(found[source]) > 1:
            mixed.append(source)
    print(f"{len(mixed)} source writes more than one unit: {', '.join(mixed)}")
    print("OK")
'''
(pkg / 'starter.py').write_bytes((starter_doc + top + stub + main).encode('utf-8'))
(pkg / 'practice_answer.py').write_bytes((answer_doc + top + answer + main).encode('utf-8'))
(pkg / '__init__.py').write_bytes(b'''"""Stamp units lesson.

solution.py is the worked example: it runs alone and prints its exact output.
starter.py is the optional practice variation (it prints NOT OK as shipped) and
practice_answer.py is its completed answer. tests/test_lesson.py runs the three
files alone, compares their output with the fixtures byte for byte, and checks
every function. tests/test_measurements.py runs the same functions on a seeded
week of events from three sources. Nothing else is needed.
"""
''')
for name in ('starter.py', 'practice_answer.py'):
    text = (pkg / name).read_text(encoding='utf-8')
    assert text.isascii(), name
    assert all(len(line) <= 100 for line in text.splitlines()), [line for line in text.splitlines() if len(line) > 100]
print('practice files written')
