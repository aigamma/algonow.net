"""Practice: change one behavior of the worked example.

Orbit's older store does not keep the day on which a ticket arrived, so a
job there cannot ask what arrived since its last run. The usual way out is
to count the last few days again every night. Change night_job so that it
counts the day that has just ended and the two days before it, and writes
each total over. As the file is written, it counts only the day that has
just ended, like the job that shipped.

Expected: counting the last 2 days again every night: 11 of 12 tickets are in a total
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import sys

BACK = 2         # every night counts the day that has just ended, and this many days before it

# A ticket: its name, the day it was written, the day it arrived, and its
# source.
TICKETS = [
    ("t1", 1, 1, "web"), ("t2", 1, 1, "web"), ("t3", 1, 2, "mobile"), ("t4", 1, 4, "mobile"),
    ("t5", 2, 2, "web"), ("t6", 2, 2, "web"), ("t7", 2, 3, "mobile"),
    ("t8", 3, 3, "web"), ("t9", 3, 3, "mobile"), ("t10", 3, 5, "mobile"),
    ("t11", 4, 4, "web"), ("t12", 4, 4, "web"),
]
NIGHTS = [1, 2, 3, 4, 5]     # the job runs at the end of each of these days


def arrived_by(tickets, night):
    """The store at the end of a night: the tickets that have arrived."""
    store = []
    for ticket in tickets:
        if ticket[2] <= night:
            store.append(ticket)
    return store


def count(store, day):
    """How many tickets of a day are in the store."""
    total = 0
    for name, written, arrived, source in store:
        if written == day:
            total += 1
    return total


def night_job(totals, store, last, night):
    """Your change goes here. As shipped: the day that has just ended is
    counted, once. Returns the days it counted."""
    totals[night] = count(store, night)
    return [night]


def run(tickets, nights):
    """The job on each of the given nights, on the store of that night.
    Returns the totals by day, and how many times a day was counted."""
    totals = {}
    counts = 0
    last = 0
    for night in nights:
        counts += len(night_job(totals, arrived_by(tickets, night), last, night))
        last = night
    return totals, counts


if __name__ == "__main__":
    got = night_job({}, TICKETS, 4, 5)
    if got != [3, 4, 5]:
        print(f"NOT OK: night 5 counts the days 3, 4, and 5; got {got}")
        sys.exit(1)
    got = night_job({}, TICKETS, 1, 2)
    if got != [1, 2]:
        print(f"NOT OK: night 2 counts the days 1 and 2, since there is no day before day 1; "
              f"got {got}")
        sys.exit(1)
    totals = {1: 2, 3: 2, 4: 2}
    night_job(totals, TICKETS, 4, 5)
    if totals.get(3) != 3 or totals.get(4) != 2:
        print(f"NOT OK: a total is written over, so day 3 has 3 and day 4 has 2; got {totals}")
        sys.exit(1)
    if totals.get(1) != 2:
        print(f"NOT OK: a day that is further back keeps its total, so day 1 has 2; got {totals}")
        sys.exit(1)

    totals, counts = run(TICKETS, NIGHTS)
    print(f"counting the last {BACK} days again every night: {sum(totals.values())} of "
          f"{len(TICKETS)} tickets are in a total")
    print(f"a day was counted {counts} times")
    for name, written, arrived, source in TICKETS:
        if arrived - written > BACK:
            print(f"in no total: {name}, which was written on day {written} "
                  f"and arrived on day {arrived}")
    print("OK")
