"""Read a timestamp in the unit that fits the window.

Orbit files every event of its assistant under the day it happened. The
events come from three places: the service writes the time in seconds,
the web client in milliseconds, and the export of the warehouse in
microseconds. Each is a plain number, counted from the first moment of
1970, and nothing in a number says which unit it is in. The pipeline
that shipped read every stamp as seconds. The events of the service were
filed right. The others went under days millions of days away, in files
that no report opens, and the counts of a day were short.

The rule: a time has to lie in a window, from the launch of the product
to the end of the batch. A stamp is read in the one unit that puts it
inside the window, and a stamp that no unit puts there is set aside.

No file is read and no clock is asked: the events and the window are in
the file.

Run alone: python solution.py
"""
from datetime import datetime, timezone

DAY = 86400  # seconds
START = 1704067200  # 2024-01-01 00:00 UTC, the launch of the product
BATCH = 1767225600  # 2026-01-01 00:00 UTC, the first day of the batch
END = 1767398400  # 2026-01-03 00:00 UTC, the end of its last day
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


def as_seconds(stamp):
    """As shipped: every stamp is a number of seconds."""
    return stamp, "seconds"


def in_window(stamp, start=START, end=END):
    """The rule: the stamp in seconds, read in the one unit that puts it
    inside the window, with the name of that unit. A stamp that no unit
    puts there, or more than one, is refused."""
    fits = []
    for unit, per_second in UNITS:
        seconds = stamp / per_second
        if start <= seconds < end:
            fits.append((seconds, unit))
    if len(fits) != 1:
        raise ValueError(f"no single unit puts {stamp} between {start} and {end}")
    return fits[0]


def filed(events, read):
    """Files each event under its day, counted from the first day of
    1970. Gives the ids of each day, and the ids that were set aside
    because their stamp was refused."""
    days, aside = {}, []
    for number, source, stamp in events:
        try:
            seconds, unit = read(stamp)
        except ValueError:
            aside.append(number)
            continue
        days.setdefault(int(seconds // DAY), []).append(number)
    return days, aside


def moment(seconds):
    """A time in seconds as a date and a time of day, in UTC."""
    return datetime.fromtimestamp(seconds, timezone.utc).strftime("%Y-%m-%d %H:%M:%S")


def told(stamp):
    """One stamp as the rule reads it, in words."""
    try:
        seconds, unit = in_window(stamp)
    except ValueError:
        return "set aside"
    return f"{unit:<14}{moment(seconds)}"


def counted(days, first, last):
    """How many events are filed under a day of the batch, under a later
    day, and under an earlier one."""
    inside, later, earlier = 0, 0, 0
    for day in days:
        if day > last:
            later += len(days[day])
        elif day < first:
            earlier += len(days[day])
        else:
            inside += len(days[day])
    return inside, later, earlier


if __name__ == "__main__":
    kept = repr(EVENTS)
    old, none = filed(EVENTS, as_seconds)
    new, aside = filed(EVENTS, in_window)
    first, last = BATCH // DAY, END // DAY - 1

    print(f"{'id':>3}  {'source':<8}{'stamp':<18}{'as shipped':<18}with the rule")
    for number, source, stamp in EVENTS:
        day = f"day {int(as_seconds(stamp)[0] // DAY)}"
        print(f"{number:>3}  {source:<8}{stamp:<18}{day:<18}{told(stamp)}")
    print()
    print(f"the batch is days {first} and {last}: "
          f"{moment(first * DAY)[:10]} and {moment(last * DAY)[:10]}")
    inside, later, earlier = counted(old, first, last)
    print(f"as shipped: {inside} of {len(EVENTS)} events are filed under a day of the batch, "
          f"{later} under later days, and {earlier} under an earlier one")
    inside, later, earlier = counted(new, first, last)
    print(f"with the rule: {inside} of {len(EVENTS)} events are filed under a day of the batch, "
          f"and {len(aside)} is set aside")

    assert counted(old, first, last) == (3, 6, 1), "as shipped only the stamps in seconds are right"
    assert (inside, later, earlier, aside) == (9, 0, 0, [6]), "nine in the batch, the zero aside"
    assert new == {20454: [1, 2, 3, 4, 5], 20455: [7, 8, 9, 10]}, "five events and four"
    assert none == [], "as shipped no stamp is refused"
    assert in_window(1767225660000) == (1767225660.0, "milliseconds"), "a thousandth of the stamp"
    assert in_window(EVENTS[9][2])[1] == "milliseconds", "the unit is read from the stamp itself"
    assert told(1767398400) == "set aside", "the end of the window is outside it"
    assert repr(EVENTS) == kept, "the input is as it was"
    print("OK")
