"""Answer to the practice variation: a ticket gets the tier that the
record gave when its day began, and not one that was written down later.
Everything outside the marked region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
import sys

# the tier of each customer: (the day a change came into force, the tier
# from then on, the day the change was written down), in the order of the
# days in force. A day written as year-month-day compares as text.
HISTORY = {
    "acme": [("2026-01-05", "standard", "2026-01-05"),
             ("2026-03-12", "priority", "2026-03-20")],
    "cedar": [("2026-01-20", "standard", "2026-01-20"),
              ("2026-02-18", "priority", "2026-02-10")],
    "elm": [("2026-02-10", "standard", "2026-02-10"),
            ("2026-03-01", "trial", "2026-04-10"),
            ("2026-04-03", "priority", "2026-04-03")],
}

# ticket, customer, and the day it was opened
TICKETS = [
    ("t01", "acme", "2026-02-03"),
    ("t02", "cedar", "2026-02-14"),
    ("t03", "cedar", "2026-02-20"),
    ("t04", "acme", "2026-03-15"),
    ("t05", "elm", "2026-03-10"),
    ("t06", "acme", "2026-03-25"),
    ("t07", "elm", "2026-04-05"),
    ("t08", "elm", "2026-03-28"),
    ("t09", "elm", "2026-04-12"),
]


def in_force(history, day):
    """The tier that was in force when a day began, whenever that was
    written down: that of the last change before the day."""
    tier = None
    for began, value, written in history:
        if began >= day:
            break
        tier = value
    return tier


# --- answer begins ---
def on_record(history, day):
    """What the record said when a day began: the tier of the last change
    that had come into force before the day and was written down before
    the day."""
    tier = None
    for began, value, written in history:
        if began >= day:
            break
        if written >= day:
            continue
        tier = value
    return tier
# --- answer ends ---


if __name__ == "__main__":
    said = on_record(HISTORY["acme"], "2026-03-15")
    if said != "standard":
        print(f"NOT OK: on 2026-03-15 the record of acme still said standard, and not {said}: "
              "the change was written down on 2026-03-20")
        sys.exit(1)
    said = on_record(HISTORY["cedar"], "2026-02-14")
    if said != "standard":
        print(f"NOT OK: on 2026-02-14 cedar was standard, and not {said}: the change was "
              "written down ahead and came into force on 2026-02-18")
        sys.exit(1)
    said = on_record(HISTORY["elm"], "2026-04-05")
    if said != "priority":
        print(f"NOT OK: on 2026-04-05 the record of elm said priority, and not {said}: a change "
              "that was written down later is skipped, and the ones after it still count")
        sys.exit(1)
    said = on_record(HISTORY["elm"], "2026-04-12")
    if said != "priority":
        print(f"NOT OK: on 2026-04-12 the record of elm said priority, and not {said}: the trial "
              "was written down last, but priority came into force after it")
        sys.exit(1)
    said = on_record(HISTORY["acme"], "2026-03-20")
    if said != "standard":
        print(f"NOT OK: on 2026-03-20 the record of acme said standard, and not {said}: a change "
              "that is written down on the day itself does not count yet")
        sys.exit(1)

    other = []
    for ticket, customer, day in TICKETS:
        if on_record(HISTORY[customer], day) != in_force(HISTORY[customer], day):
            other.append(ticket)
    print(f"{len(other)} of {len(TICKETS)} tickets get another tier from the record than from "
          f"what was in force: {', '.join(other)}")
    print(f"t04 of acme, opened on 2026-03-15: {on_record(HISTORY['acme'], '2026-03-15')} on "
          f"record, and {in_force(HISTORY['acme'], '2026-03-15')} in force")
    print("OK")
