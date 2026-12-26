"""Practice: change one behavior of the worked example.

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
import sys
from datetime import datetime, timedelta, timezone

OFFICE = 9          # the office in Tokyo is nine hours ahead of UTC, all year

EVENTS = [
    ("e01", "2026-03-03T22:15:00+01:00"),
    ("e02", "2026-03-03T23:40:00-05:00"),
    ("e03", "2026-03-04T00:20:00+01:00"),
    ("e04", "2026-03-04T08:05:00+09:00"),
    ("e05", "2026-03-04T01:10:00Z"),
    ("e06", "2026-03-04T10:30:00+01:00"),
    ("e07", "2026-03-04T19:45:00-05:00"),
    ("e08", "2026-03-04T12:00:00"),             # no offset: which clock is this?
    ("e09", "2026-03-05T06:30:00+09:00"),
    ("e10", "2026-03-05T02:00:00+00:00"),
    ("e11", "03/04/2026 14:00"),                # another format
    ("e12", "2026-03-05T00:10:00+01:00"),
]


def moment(stamp):
    """The moment that a timestamp names, as a time in UTC, and no reason;
    or nothing and the reason why the text names no moment."""
    try:
        parsed = datetime.fromisoformat(stamp)
    except ValueError:
        return None, "not a timestamp"
    if parsed.tzinfo is None:
        return None, "no offset"
    return parsed.astimezone(timezone.utc), None


def day_at(when, hours):
    """Your change goes here. As shipped the day is the one in UTC,
    whatever the hours are."""
    return when.date().isoformat()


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
    print("\nOK")
