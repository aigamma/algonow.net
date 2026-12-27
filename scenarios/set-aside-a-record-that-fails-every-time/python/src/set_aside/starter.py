"""Practice: change one behavior of the worked example.

For a while the store of rows cannot be reached, and the work fails for
every ticket. As the file is written, each of those tries is counted
against the ticket that happens to be at the place. After three tries a
good ticket is set aside, and then the next one. Change run_once so that
a try that ends with ConnectionError is not counted.

Expected: set aside: t8 after 3 tries
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import sys

LIMIT = 3         # a ticket is tried this many times, and then set aside
MOST = 20         # the supervisor starts at most this many runs

TICKETS = [
    ("t1", "12.50"), ("t2", "8.00"), ("t3", "40.00"), ("t4", "19.99"),
    ("t5", "5.00"), ("t6", "7.25"), ("t7", "60.00"), ("t8", "n/a"),
]
DOWN = 7          # for the first 7 tries the store of rows cannot be reached


def handle(ticket, world):
    """The work on one ticket: its amount as a number. While the store of
    rows cannot be reached, the work fails for every ticket."""
    name, amount = ticket
    if world["down"] > 0:
        world["down"] -= 1
        raise ConnectionError
    return float(amount)


def supervise(run, tickets, world, most):
    """Start `run` again after every crash, at most `most` times. The
    store, and for every run where it began, where it ended, and how."""
    store = {"place": 0, "rows": {}, "tries": {}, "aside": {}}
    log = []
    while store["place"] < len(tickets) and len(log) < most:
        began = store["place"]
        how = "no crash"
        try:
            run(tickets, store, world)
        except Exception as problem:
            how = f"crashed: {type(problem).__name__}"
        log.append((began, store["place"], how))
    return store, log


def run_once(tickets, store, world):
    """Your change goes here. As shipped: the rule of the worked example,
    which counts every try, whatever made it fail."""
    place = store["place"]
    while place < len(tickets):
        name = tickets[place][0]
        tries = store["tries"].get(name, 0)
        if tries >= LIMIT:
            store["aside"][name] = tries
        else:
            store["tries"][name] = tries + 1
            store["rows"][name] = handle(tickets[place], world)
        place += 1
        store["place"] = place


if __name__ == "__main__":
    store, log = supervise(run_once, TICKETS, {"down": DOWN}, MOST)
    aside = ", ".join(store["aside"])
    if "t8" not in store["aside"]:
        print(f"NOT OK: a ticket that fails every time is still set aside; set aside: {aside}")
        sys.exit(1)
    if len(store["rows"]) + len(store["aside"]) != len(TICKETS):
        print(f"NOT OK: every ticket is written or set aside; written: {len(store['rows'])}, "
              f"set aside: {len(store['aside'])}, of {len(TICKETS)}")
        sys.exit(1)
    if list(store["aside"]) != ["t8"]:
        print(f"NOT OK: an outage must not set a good ticket aside; set aside: {aside}")
        sys.exit(1)
    print(f"{len(log)} runs, {len(store['rows'])} of {len(TICKETS)} tickets written")
    for name, tries in store["aside"].items():
        print(f"set aside: {name} after {tries} tries")
    print("OK")
