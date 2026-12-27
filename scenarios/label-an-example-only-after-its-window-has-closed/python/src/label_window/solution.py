"""Label an example only after its window has closed.

Orbit trains a model that says whether a support ticket will be escalated
to an engineer. The training set was built from a snapshot: a ticket with
an escalation on file was a yes, and every other ticket was a no. But an
escalation comes days after a ticket is opened. A ticket opened two days
ago has no escalation yet, and it got the same no as a ticket that was
opened a month ago and never escalated.

The rule: every ticket gets the same window, its first 14 days. A ticket
whose window has closed is a yes if it was escalated inside the window,
and a no otherwise. A ticket whose window is still open has no label yet:
it waits, whether it has been escalated or not, and it is counted.

Run alone: python solution.py
"""
from datetime import date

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

# What the next month brought: one more escalation.
LATER = {"t6": "2026-04-01"}
MONTH_LATER = "2026-04-30"


def days_between(first, second):
    """How many days the second day lies after the first."""
    return (date.fromisoformat(second) - date.fromisoformat(first)).days


def as_shipped(escalated):
    """What shipped: a yes if an escalation is on file, and a no otherwise.
    Neither the day the ticket was opened nor the day of the snapshot is
    asked for."""
    if escalated is not None:
        return 1
    return 0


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


def text_of(answer):
    """The word for a label."""
    if answer is None:
        return "not yet"
    if answer == 1:
        return "yes"
    return "no"


def tally(labels):
    """How many of the labels are yes, no, and not yet."""
    yes, no, waiting = 0, 0, 0
    for answer in labels.values():
        if answer is None:
            waiting += 1
        elif answer == 1:
            yes += 1
        else:
            no += 1
    return yes, no, waiting


def changed(before, after):
    """The names whose label was given before and is another one after.
    A label that was not given yet cannot change."""
    names = []
    for name in before:
        if before[name] is not None and before[name] != after[name]:
            names.append(name)
    return names


if __name__ == "__main__":
    print(f"a window of {WINDOW} days, and a snapshot on {TODAY}")
    print()
    print("ticket  opened      days  as shipped  with the rule")
    shipped, ruled, shipped_later, ruled_later = {}, {}, {}, {}
    for name, opened, escalated in TICKETS:
        on_file_later = LATER.get(name, escalated)
        shipped[name] = as_shipped(escalated)
        ruled[name] = label(opened, escalated, TODAY, WINDOW)
        shipped_later[name] = as_shipped(on_file_later)
        ruled_later[name] = label(opened, on_file_later, MONTH_LATER, WINDOW)
        days = days_between(opened, TODAY)
        print(f"{name:<8}{opened}  {days:>4}  {text_of(shipped[name]):<12}{text_of(ruled[name])}")

    yes, no, waiting = tally(shipped)
    print()
    print(f"as shipped: {yes + no} labels, {yes} yes and {no} no")
    yes, no, waiting = tally(ruled)
    print(f"with the rule: {yes + no} labels, {yes} yes and {no} no, and {waiting} not yet")

    waited = {}
    for name in ruled:
        if ruled[name] is None:
            waited[name] = ruled_later[name]
    late_yes, late_no, _ = tally(waited)
    moved = changed(shipped, shipped_later)
    held = changed(ruled, ruled_later)
    print()
    print(f"a month later, on {MONTH_LATER}:")
    print(f"as shipped, {len(moved)} of {len(shipped)} labels changed: {', '.join(moved)}")
    print(f"with the rule, {len(held)} of {yes + no} labels changed, "
          f"and the {waiting} that waited are {late_yes} yes and {late_no} no")

    assert days_between("2026-03-02", TODAY) == 29, "days are counted across a month"
    assert tally(shipped) == (4, 4, 0), "as shipped every ticket has a label"
    assert tally(ruled) == (2, 3, 3), "with the rule three tickets wait"
    assert ruled["t3"] == 0, "an escalation after the window is a no"
    assert ruled["t7"] is None, "an open window is not yet, also with an escalation"
    assert moved == ["t6"] and held == [], "only a label as shipped changes later"
    print("OK")
