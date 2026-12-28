"""The trace that the animation must replay, derived from the lesson files:
for each event its stamp, the day it is filed under as shipped, and how the
rule reads it; the days of the batch and how many events each way files
under them; then the units that each source wrote, by both versions of the
practice variation. And, for the port of the functions that the animation
runs on, what Python gives for other stamps."""
from stamp_units import practice_answer, solution, starter

# Stamps made by hand, each for one purpose: the three units, the two ends of the window in each unit, stamps a
# little outside it, zero, a stamp below zero, one with a fraction in every unit, and stamps far too large.
STAMPS = [1767225600, 1767225600.5, 1767225660000, 1767225720000000, 1704067200, 1704067199.999, 1767398400, 1767398399.999, 1704067200000, 1704067199999, 1767398400000, 1767398399999, 1704067200000000, 1704067199999999,
          1767398400000000, 1767398399999999, 0, -5, -86401, 1, 86399, 86400, 1000000000, 1767225600123.5, 1767225600123456.5, 1767225600000000000, 2500000000, 2500000000000, 1735689600, 1735689600.25]
# Other windows: a later one, one of a single second, an empty one, and one so wide that two units fit a stamp.
WINDOWS = [(1767225600, 1767312000), (1767225660, 1767225661), (1767225660, 1767225660), (1, 10000000000000), (0, 1)]
LISTS = [[0, 1, 2, 3], [16, 17, 18], [], [2, 2, 0, 28, 29, 26], [10, 11, 14, 15, 3, 7]]
SOURCES = ["api", "web", "export", "probe"]
# The first moment of 2100, in seconds. Up to here every platform turns seconds into a date; far beyond it some
# stop with an OSError and others with a ValueError, so no moment is asked for there.
SAFE = 4102444800


def tried(function, *given):
    """What a function gives, or the name of its error and what it says."""
    try:
        return function(*given)
    except (KeyError, TypeError, ValueError) as error:
        return {"error": type(error).__name__, "says": str(error)}


def pairs(days):
    """The days of a filing in sorted order, each with its ids."""
    return [[day, list(ids)] for day, ids in sorted(days.items())]


def read(stamp, *window):
    """How the rule reads a stamp: its seconds, its unit and its moment, or the refusal."""
    found = tried(solution.in_window, stamp, *window)
    if isinstance(found, dict):
        return found
    return {"seconds": found[0], "unit": found[1], "moment": solution.moment(found[0]) if 0 <= found[0] < SAFE else None, "day": int(found[0] // solution.DAY)}


def derive_trace():
    events = solution.EVENTS
    first, last = solution.BATCH // solution.DAY, solution.END // solution.DAY - 1
    old, none = solution.filed(events, solution.as_seconds)
    new, aside = solution.filed(events, solution.in_window)
    rows, units = [], {}
    for number, source, stamp in events:
        found = read(stamp)
        rows.append({"id": number, "source": source, "stamp": stamp, "text": repr(stamp), "shipped": int(solution.as_seconds(stamp)[0] // solution.DAY), "rule": None if "error" in found else found, "told": solution.told(stamp)})
        if "error" not in found:
            units[found["unit"]] = units.get(found["unit"], 0) + 1
    answer, shipped = practice_answer.units_of(practice_answer.EVENTS), starter.units_of(starter.EVENTS)
    return {"window": [solution.START, solution.END], "batch": [[first, solution.moment(first * solution.DAY)[:10]], [last, solution.moment(last * solution.DAY)[:10]]], "events": rows,
            "shipped": {"counted": list(solution.counted(old, first, last)), "aside": none, "days": pairs(old)}, "rule": {"counted": list(solution.counted(new, first, last)), "aside": aside, "days": pairs(new), "units": [[unit, units.get(unit, 0)] for unit, per_second in solution.UNITS]},
            "practice": {"events": [list(event) for event in practice_answer.EVENTS], "shipped": [[source, unit] for source, unit in shipped.items()], "answer": [[source, list(found)] for source, found in answer.items()],
                         "mixed": [source for source, found in answer.items() if len(found) > 1]}}


def derive_checking():
    """What Python gives, for the port to be held against: for stamps made by hand the day as shipped, how the rule
    reads each in the window of the lesson and in other windows, and what is told of it; for lists of them how they
    are filed and counted each way; and the units of each source, by both versions of the practice variation."""
    read_each = [[stamp, repr(stamp), int(solution.as_seconds(stamp)[0] // solution.DAY), read(stamp), solution.told(stamp), [read(stamp, start, end) for start, end in WINDOWS]] for stamp in STAMPS]
    first, last = solution.BATCH // solution.DAY, solution.END // solution.DAY - 1
    lists = []
    for places in LISTS:
        events = [(place + 1, SOURCES[place % 4], STAMPS[place]) for place in places]
        old, none = solution.filed(events, solution.as_seconds)
        new, aside = solution.filed(events, solution.in_window)
        lists.append({"events": [list(event) for event in events], "shipped": [pairs(old), none, list(solution.counted(old, first, last))], "rule": [pairs(new), aside, list(solution.counted(new, first, last))],
                      "units": [[[source, unit] for source, unit in starter.units_of(events).items()], [[source, list(found)] for source, found in practice_answer.units_of(events).items()]]})
    return {"windows": [list(one) for one in WINDOWS], "stamps": read_each, "lists": lists, "moments": [[seconds, solution.moment(seconds)] for seconds in (0, 59.999, 86399, 86400, 1704067200, 1767225600.5, 1767398399.999, 951782400, 1709251199.25, 59.9999996, 1767225599.9999998, 59.9999994)]}
