"""Practice: change one behavior of the worked example.

Three tickets wait for their label. From which day on can each of them
be labeled? Change ready_on so that it returns the first day on which the
window of a ticket has closed, as text: the day the ticket was opened plus
the days of the window. timedelta is imported for this. As the file is
written, ready_on returns the day the ticket was opened.

Expected: t6 can be labeled from 2026-04-03.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import sys
from datetime import date, timedelta

# A ticket: its name, the day it was opened, and the day it was escalated,
# or None when no escalation is on file.
TICKETS = [
    ("t1", "2026-03-02", "2026-03-05"),
    ("t2", "2026-03-04", None),
    ("t3", "2026-03-06", "2026-03-28"),
    ("t4", "2026-03-10", None),
    ("t5", "2026-03-14", "2026-03-20"),
    ("t6", "2026-03-20", None),
    ("t7", "2026-03-24", "2026-03-26"),
    ("t8", "2026-03-29", None),
]
TODAY = "2026-03-31"      # the snapshot holds every day before this one
WINDOW = 14               # the days in which an escalation counts


def days_between(first, second):
    """How many days the second day lies after the first."""
    return (date.fromisoformat(second) - date.fromisoformat(first)).days


def label(opened, escalated, today, window):
    """1 for yes, 0 for no, and None for not yet.

    The window of a ticket is its first `window` days, and the day it was
    opened is the first of them. While one of those days is still to come,
    nothing is said."""
    if escalated is not None and days_between(opened, escalated) < 0:
        raise ValueError(f"escalated on {escalated}, before it was opened on {opened}")
    if days_between(opened, today) < window:
        return None
    if escalated is not None and days_between(opened, escalated) < window:
        return 1
    return 0


def ready_on(opened, window):
    """Your change goes here. As shipped: the day the ticket was opened is
    returned, as if its window had closed at once."""
    return opened


if __name__ == "__main__":
    got = ready_on("2026-03-02", 14)
    if got != "2026-03-16":
        print(f"NOT OK: a ticket opened on 2026-03-02 is ready on '2026-03-16'; got {got!r}")
        sys.exit(1)
    got = ready_on("2026-03-20", 14)
    if got != "2026-04-03":
        print(f"NOT OK: over the end of a month: ready on '2026-04-03'; got {got!r}")
        sys.exit(1)
    got = ready_on("2028-02-20", 14)
    if got != "2028-03-05":
        print(f"NOT OK: 2028 has a February 29: ready on '2028-03-05'; got {got!r}")
        sys.exit(1)
    got = ready_on("2026-03-02", 30)
    if got != "2026-04-01":
        print(f"NOT OK: with a window of 30 days: ready on '2026-04-01'; got {got!r}")
        sys.exit(1)

    print(f"a window of {WINDOW} days, and a snapshot on {TODAY}\n")
    for name, opened, escalated in TICKETS:
        if label(opened, escalated, TODAY, WINDOW) is None:
            print(f"{name} opened {opened}: it can be labeled from {ready_on(opened, WINDOW)}")
    print("\nOK")
