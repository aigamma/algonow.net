"""Check a daily count against the same weekday, and not against yesterday.

Orbit writes one file of support tickets a day, and a check pages the
engineer on call when a day has fewer than 70% of the tickets of the
day before. Support is quiet at the weekend, so the check fires every
Saturday. And on a Monday, after a quiet Sunday, it can never fire: a
Monday that lost half its tickets went through.

The rule: hold a day against days of its own weekday. What to expect is
the median of the last five days with that weekday, and a day is off
when it has fewer than 70% of that.

Run alone: python solution.py
"""
import datetime
import statistics

START = "2026-01-05"          # the day of the first count, a Monday
NAMES = ("Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun")
LOW = 70                      # a day is off under this many in 100 of what is expected
WEEKS = 5                     # how many earlier days of the same weekday are looked at

COUNTS = [
    1128, 1087, 1036, 1000, 923, 386, 308,
    1136, 1100, 1067, 1024, 950, 371, 306,
    1142, 1048, 1019, 1015, 934, 382, 294,
    1147, 1065, 1041, 994, 964, 390, 308,
    1119, 1110, 1026, 1033, 959, 372, 305,
    582, 1087, 1071, 1031, 928, 380, 295,
]


def yesterday(counts, day):
    """As shipped: what to expect of a day is the count of the day
    before. None for the first day."""
    if day < 1:
        return None
    return counts[day - 1]


def same_weekday(counts, day, weeks=WEEKS):
    """What to expect of a day: the median of the last days that have
    its weekday. None while there are too few of them."""
    if day < 7 * weeks:
        return None
    return statistics.median(counts[day - 7 * weeks:day:7])


def off(count, expected):
    """Whether a count is under its share of what is expected. A day
    with nothing to expect is not off."""
    return expected is not None and count * 100 < expected * LOW


def alerts(counts, expect):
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
    print(f"{'day':<16}{'count':>6}{'yesterday':>11}{'as shipped':>12}{'same weekday':>14}"
          f"{'with the rule':>15}")
    for day in range(len(COUNTS) - 7, len(COUNTS)):
        count = COUNTS[day]
        before, usual = yesterday(COUNTS, day), same_weekday(COUNTS, day)
        old = "ALERT" if off(count, before) else "-"
        new = "ALERT" if off(count, usual) else "-"
        print(f"{named(day):<16}{count:>6}{before:>11}{old:>12}{usual:>14}{new:>15}")
    print()
    old, new = alerts(COUNTS, yesterday), alerts(COUNTS, same_weekday)
    days = []
    for day in old:
        weekday = named(day).split()[1]
        if weekday not in days:
            days.append(weekday)
    print(f"as shipped the check fires on {len(old)} of {len(COUNTS)} days: every {' '.join(days)}")
    for day in new:
        usual = same_weekday(COUNTS, day)
        print(f"with the rule it fires on {named(day)}, which has {COUNTS[day]} tickets "
              f"where {usual} are expected: {COUNTS[day] / usual:.0%}")

    assert new == [35] and 35 not in old, "the Monday that lost half its tickets"
    assert same_weekday(COUNTS, 34) is None and yesterday(COUNTS, 0) is None, "too little to go by"
    assert same_weekday(COUNTS, 35) == 1136 == sorted(COUNTS[0:35:7])[2], "the middle of five"
    assert not off(700, 1000) and off(699, 1000) and not off(0, None), "under 70 in 100"
    assert same_weekday(list(range(50)), 40, 3) == 26, "every seventh day back: 19, 26 and 33"
    assert named(0) == "2026-01-05 Mon" and named(41) == "2026-02-15 Sun", "the days by name"
    print("OK")
