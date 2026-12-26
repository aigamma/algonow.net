"""Worked example: put each event in the day of one clock.

Orbit's pipeline writes one file of conversations for each day, and the day
was the first ten characters of the timestamp. The timestamps come from
servers in three regions, each with its own offset from UTC. An event at
23:40 in New York is 04:40 on the next day in UTC, and it went into the file
of the day before. The files of two days overlapped in time, the job that
closes a day missed events that were still arriving, and one timestamp in
another format made a file of its own. This file reads each timestamp as a
moment, and takes the day of that moment in UTC.

Input: twelve events, each an id and a timestamp as it was written. Inline.
Output: the day of each event both ways, the events of each UTC day in the
order of time, and the events that are set aside.
Run alone: python solution.py   (Python 3.11 or newer, for the Z at the end of a timestamp)
"""
from datetime import datetime, timezone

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


def day_shipped(stamp):
    """What shipped: the first ten characters of the timestamp."""
    return stamp[:10]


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


def partition(events):
    """The ids of the events of each UTC day, in the order of time, and
    the (id, reason) pairs of the events that are set aside."""
    found = {}
    aside = []
    for event_id, stamp in events:
        when, reason = moment(stamp)
        if when is None:
            aside.append((event_id, reason))
        else:
            found.setdefault(when.date().isoformat(), []).append((when, event_id))
    days = {}
    for day in sorted(found):
        days[day] = []
        for when, event_id in sorted(found[day]):
            days[day].append(event_id)
    return days, aside


if __name__ == "__main__":
    days, aside = partition(EVENTS)
    reasons = dict(aside)
    print(f"{len(EVENTS)} events, with their timestamps as they were written")

    print(f"\n{'id':<5}{'timestamp':<28}{'day as shipped':<16}{'moment in UTC':<18}day")
    moved = 0
    for event_id, stamp in EVENTS:
        when, reason = moment(stamp)
        if when is None:
            print(f"{event_id:<5}{stamp:<28}{day_shipped(stamp):<16}{'none':<18}set aside: {reason}")
        else:
            day = when.date().isoformat()
            if day != day_shipped(stamp):
                moved += 1
            print(f"{event_id:<5}{stamp:<28}{day_shipped(stamp):<16}{when.strftime('%m-%d %H:%M'):<18}{day}")

    shipped = {}
    for event_id, stamp in EVENTS:
        shipped.setdefault(day_shipped(stamp), []).append(event_id)
    print(f"\nas shipped, {len(shipped)} files:")
    for day in sorted(shipped):
        print(f"  {day:<12}{' '.join(shipped[day])}")
    print(f"by the day in UTC, {len(days)} files, each in the order of time:")
    for day, ids in days.items():
        print(f"  {day:<12}{' '.join(ids)}")
    print(f"set aside: {len(aside)}; in another day than as shipped: {moved}")

    assert list(days) == ["2026-03-03", "2026-03-04", "2026-03-05"] and len(shipped) == 4
    assert moved == 6 and reasons == {"e08": "no offset", "e11": "not a timestamp"}
    assert days["2026-03-04"][:2] == ["e05", "e02"], "in time, e05 comes before e02, whatever the texts say"
    print("\nOK")
