"""Set aside a record that fails every time.

Orbit's pipeline reads refund tickets from a stream and writes one row
for each. The worker saves its place after every ticket. When the work on
a ticket fails, the run ends, and a supervisor starts a new run at the
saved place. One ticket had an amount that was no number. Every run died
on it, and every ticket behind it waited.

The rule: count the tries for the ticket at the place, in the store,
before the work begins. A ticket that has been tried LIMIT times is set
aside with its count, and the place moves on. What is set aside is kept
and counted, never dropped.

The count is written before the work, because a run that dies in the
work writes nothing afterwards.

Nothing here is a real stream. The tickets are a list, the store is a
dictionary that outlives a run, and three faults are played by handle: a
write that times out once, an amount that is no number, and a ticket
that kills the process.

Run alone: python solution.py
"""

LIMIT = 3         # a ticket is tried this many times, and then set aside
MOST = 10         # the supervisor starts at most this many runs

TICKETS = [
    ("t1", "12.50"), ("t2", "8.00"), ("t3", "40.00"), ("t4", "19.99"),
    ("t5", "5.00"), ("t6", "n/a"), ("t7", "7.25"), ("t8", "60.00"),
    ("t9", "31.40"), ("t10", "3.10"),
]
BLIPS = {"t4": 1}     # the write of t4 times out once, and then it works
KILLS = ["t9"]        # the work on t9 kills the process, every time


def handle(ticket, blips):
    """The work on one ticket: its amount as a number. A fault is raised
    as an error, and float raises one by itself for an amount like n/a."""
    name, amount = ticket
    if blips.get(name, 0) > 0:
        blips[name] -= 1
        raise TimeoutError
    if name in KILLS:
        raise MemoryError
    return float(amount)


def as_shipped(tickets, store, blips):
    """One run of what shipped: from the saved place on. A fault ends the
    run, and the place stays where it is."""
    place = store["place"]
    while place < len(tickets):
        name = tickets[place][0]
        store["rows"][name] = handle(tickets[place], blips)
        place += 1
        store["place"] = place


def by_the_rule(tickets, store, blips):
    """One run of the rule. A try is counted in the store before the work,
    so that a run that dies in the work has still been counted."""
    place = store["place"]
    while place < len(tickets):
        name = tickets[place][0]
        tries = store["tries"].get(name, 0)
        if tries >= LIMIT:
            store["aside"][name] = tries
        else:
            store["tries"][name] = tries + 1
            store["rows"][name] = handle(tickets[place], blips)
        place += 1
        store["place"] = place


def supervise(run, tickets, blips, most):
    """Start `run` again after every crash, at most `most` times. The
    store, and for every run where it began, where it ended, and how."""
    store = {"place": 0, "rows": {}, "tries": {}, "aside": {}}
    log = []
    while store["place"] < len(tickets) and len(log) < most:
        began = store["place"]
        how = "no crash"
        try:
            run(tickets, store, blips)
        except Exception as problem:
            how = f"crashed: {type(problem).__name__}"
        log.append((began, store["place"], how))
    return store, log


def at(tickets, place):
    """The name of the ticket at a place, or the end."""
    if place == len(tickets):
        return "the end"
    return tickets[place][0]


if __name__ == "__main__":
    shipped, shipped_log = supervise(as_shipped, TICKETS, dict(BLIPS), MOST)
    ruled, log = supervise(by_the_rule, TICKETS, dict(BLIPS), MOST)
    for way, store, runs in (("as shipped", shipped, shipped_log), ("the rule", ruled, log)):
        print(f"{way}: {len(runs)} runs, {len(store['rows'])} of {len(TICKETS)} tickets written, "
              f"and the place is at {at(TICKETS, store['place'])}")
    print()
    print(f"the rule, run by run, with at most {LIMIT} tries for a ticket")
    print("run  from  to       and then")
    for number, (began, ended, how) in enumerate(log, start=1):
        print(f"{number:<4} {at(TICKETS, began):<5} {at(TICKETS, ended):<8} {how}")
    print()
    for name, tries in ruled["aside"].items():
        print(f"set aside: {name} after {tries} tries")
    print(f"t4 was written on try {ruled['tries']['t4']}")

    assert shipped["place"] == 5 and len(shipped_log) == MOST, "as shipped the place stays at t6"
    assert ruled["place"] == len(TICKETS), "with the rule the stream reaches its end"
    assert ruled["aside"] == {"t6": LIMIT, "t9": LIMIT}, "the two tickets that fail every time"
    assert len(ruled["rows"]) + len(ruled["aside"]) == len(TICKETS), "written or set aside"
    assert ruled["tries"]["t4"] == 2 and ruled["rows"]["t4"] == 19.99, "a fault that passes"
    assert shipped["aside"] == {} and len(shipped["rows"]) == 5, "what shipped sets nothing aside"
    print("OK")
