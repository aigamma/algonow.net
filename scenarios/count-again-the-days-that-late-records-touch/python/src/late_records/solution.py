"""Count again the days that late records touch.

Orbit counts its support tickets by the day they were written, for a
dashboard and for the training set of each day. A job runs every night and
counts the day that has just ended. But a ticket from the mobile app can
arrive late: the phone was offline, and the ticket comes a day or three
days after it was written. The job as shipped counted each day once, on its
own night, and never looked at it again. So every late ticket was in the
store and in no total, and the totals had fewer mobile tickets than there
were.

The rule: a job that runs at night asks what arrived since its last run,
not what happened yesterday. Every day that those arrivals touch is counted
again from all of its tickets, and the new total is written over the old
one. Written over, and not added: so that a night that runs twice changes
nothing.

Run alone: python solution.py
"""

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


def night_as_shipped(totals, store, last, night):
    """What shipped: the day that has just ended is counted, once."""
    totals[night] = count(store, night)
    return [night]


def night_by_adding(totals, store, last, night):
    """A fix that is tempting: every ticket that arrived since the last run
    adds one to the total of its day. Right until a night runs twice."""
    days = set()
    for name, written, arrived, source in store:
        if last < arrived <= night:
            totals[written] = totals.get(written, 0) + 1
            days.add(written)
    return sorted(days)


def night_by_the_rule(totals, store, last, night):
    """The rule: every day that is touched by a ticket that arrived since
    the last run is counted again, and its total is written over."""
    touched = set()
    for name, written, arrived, source in store:
        if last < arrived <= night:
            touched.add(written)
    for day in sorted(touched):
        totals[day] = count(store, day)
    return sorted(touched)


def run(tickets, nights, job):
    """The job on each of the given nights, on the store of that night. It
    remembers the last night it ran. Returns the totals by day, and the
    days that each night counted."""
    totals = {}
    work = []
    last = 0
    for night in nights:
        work.append(job(totals, arrived_by(tickets, night), last, night))
        last = night
    return totals, work


def named(days):
    """Some days in words: day 3, or days 1, 4."""
    words = []
    for day in days:
        words.append(str(day))
    if len(words) == 1:
        return "day " + words[0]
    return "days " + ", ".join(words)


if __name__ == "__main__":
    shipped, shipped_work = run(TICKETS, NIGHTS, night_as_shipped)
    added = run(TICKETS, NIGHTS, night_by_adding)[0]
    ruled, ruled_work = run(TICKETS, NIGHTS, night_by_the_rule)
    days = [1, 2, 3, 4]
    print(f"{len(TICKETS)} tickets written on days 1 to 4, and a job on the nights 1 to 5")
    print()
    print("what each night counts")
    print("  night  as shipped  with the rule")
    for night, alone, touched in zip(NIGHTS, shipped_work, ruled_work):
        print(f"  {night:>5}  {named(alone):<10}  {named(touched)}")
    print()
    print("the totals after night 5")
    print("  day  tickets  as shipped  by adding  with the rule")
    for day in days:
        print(f"  {day:>3}  {count(TICKETS, day):>7}  {shipped[day]:>10}  "
              f"{added[day]:>9}  {ruled[day]:>13}")

    in_shipped, in_ruled = sum(shipped.values()), sum(ruled.values())
    late_sources = set()
    for name, written, arrived, source in TICKETS:
        if arrived > written:
            late_sources.add(source)
    counts_shipped, counts_ruled = 0, 0
    for alone, touched in zip(shipped_work, ruled_work):
        counts_shipped += len(alone)
        counts_ruled += len(touched)
    print()
    print(f"as shipped: {in_shipped} of {len(TICKETS)} tickets are in a total; the "
          f"{len(TICKETS) - in_shipped} that are not are all from the mobile app")
    print(f"with the rule: {in_ruled} of {len(TICKETS)}, with {counts_ruled} counts of a day "
          f"where the job as shipped made {counts_shipped}")

    again_added, again_ruled = dict(added), dict(ruled)
    night_by_adding(again_added, TICKETS, 3, 4)       # the store of today: every ticket
    night_by_the_rule(again_ruled, TICKETS, 3, 4)
    print(f"night 4 run a second time: by adding {sum(again_added.values())} tickets are in "
          f"the totals, and with the rule still {sum(again_ruled.values())}")
    skipped_shipped = run(TICKETS, [1, 2, 3, 5], night_as_shipped)[0]
    skipped_ruled = run(TICKETS, [1, 2, 3, 5], night_by_the_rule)[0]
    print(f"night 4 not run at all: as shipped day 4 has no total; with the rule still "
          f"{sum(skipped_ruled.values())} of {len(TICKETS)} in a total")

    assert in_shipped == 8 and late_sources == {"mobile"}, "as shipped the late tickets are lost"
    assert ruled == {1: 4, 2: 3, 3: 3, 4: 2}, "with the rule every ticket is in its day's total"
    assert added == ruled, "adding gives the same totals when every night runs once"
    assert again_ruled == ruled, "a second run of a night changes nothing"
    assert again_added != added, "but adding counts the arrivals of that night twice"
    assert 4 not in skipped_shipped and skipped_ruled == ruled, "a night that is skipped"
    print("OK")
