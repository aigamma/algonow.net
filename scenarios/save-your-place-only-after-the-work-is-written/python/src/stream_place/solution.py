"""Save your place only after the work is written.

Orbit's pipeline reads ticket events from a stream in batches of 4,
writes them to the training store, and saves its place in the stream, so
that a job that is started again goes on where the last one stopped. The
job that shipped saved its place first and wrote the batch after. Jobs
are killed: by a deploy, by a full disk, by a machine that goes away.
Killed between the two, the job had saved a place that its work had not
reached, and the next run began after events that were never written.
Nothing failed, and the store had fewer events than the stream.

The rule: the work is written first, and the place is saved after it.
A job that is killed between the two repeats work and never skips it. So
every event is written under its own key, and a repeat puts the same
event in the same place.

Run alone: python solution.py
"""
SIZE = 4          # events in a batch
KILLED_AFTER = 7  # actions of the first run before it is killed

# The stream: an id and a text for every event, in the order they arrived.
EVENTS = [
    ("e1", "login fails"), ("e2", "card declined"), ("e3", "export is empty"),
    ("e4", "page is slow"), ("e5", "refund not shown"), ("e6", "two invoices"),
    ("e7", "wrong language"), ("e8", "password mail late"), ("e9", "chart is blank"),
    ("e10", "cannot add a seat"), ("e11", "search finds nothing"), ("e12", "app logs out"),
    ("e13", "tax is missing"), ("e14", "upload hangs"), ("e15", "alert never came"),
    ("e16", "report has two totals"),
]


def alive(state):
    """One action of a job. False when the job is killed before it can
    act: its fuel is used up."""
    if state["fuel"] == 0:
        return False
    state["fuel"] -= 1
    return True


def as_shipped(events, state):
    """One run of the job that shipped: the place is saved, and then the
    batch is written. Returns False when the run is killed."""
    while state["place"] < len(events):
        start = state["place"]
        batch = events[start:start + SIZE]
        if not alive(state):
            return False
        state["place"] = start + len(batch)
        for key, text in batch:
            if not alive(state):
                return False
            state["store"][key] = text
            state["writes"] += 1
    return True


def by_the_rule(events, state):
    """One run with the rule: the batch is written, and then the place is
    saved. Returns False when the run is killed."""
    while state["place"] < len(events):
        start = state["place"]
        batch = events[start:start + SIZE]
        for key, text in batch:
            if not alive(state):
                return False
            state["store"][key] = text
            state["writes"] += 1
        if not alive(state):
            return False
        state["place"] = start + len(batch)
    return True


def until_done(job, events, kills):
    """Start a job again and again until it is done. The first run is
    killed after kills[0] actions, the next after kills[1], and so on; the
    run after the last kill is left alone. Returns what the runs leave
    behind: the place, the store, and the number of writes."""
    state = {"place": 0, "store": {}, "writes": 0, "fuel": 0}
    for fuel in kills + [-1]:
        state["fuel"] = fuel
        if job(events, state):
            break
    return state


def lost(events, state):
    """The ids of the events that are not in the store."""
    missing = []
    for key, text in events:
        if key not in state["store"]:
            missing.append(key)
    return missing


if __name__ == "__main__":
    print(f"{len(EVENTS)} events in batches of {SIZE}; the first run is killed after "
          f"{KILLED_AFTER} actions, and the job is started again")
    print()
    shipped = until_done(as_shipped, EVENTS, [KILLED_AFTER])
    print("as shipped: the place is saved, and then the batch is written")
    print(f"  {len(shipped['store'])} of {len(EVENTS)} events are in the store; lost: "
          f"{', '.join(lost(EVENTS, shipped))}")
    print(f"  the place says {shipped['place']}: nothing is left to do, and nothing failed")
    ruled = until_done(by_the_rule, EVENTS, [KILLED_AFTER])
    print("with the rule: the batch is written, and then the place is saved")
    print(f"  {len(ruled['store'])} of {len(EVENTS)} events are in the store; "
          f"{ruled['writes']} writes, so {ruled['writes'] - len(EVENTS)} events were written "
          f"twice, each under its own key")

    losing = 0
    for moment in range(1, 20):
        if lost(EVENTS, until_done(as_shipped, EVENTS, [moment])):
            losing += 1
        assert lost(EVENTS, until_done(by_the_rule, EVENTS, [moment])) == [], "the rule loses"
    print(f"killed once, at each of 19 moments in turn: as shipped loses events at {losing} of "
          f"them, the rule at none")

    assert lost(EVENTS, shipped) == ["e6", "e7", "e8"], "the rest of the second batch"
    assert shipped["place"] == len(EVENTS), "and the place says that all is done"
    assert ruled["store"] == dict(EVENTS), "with the rule the store holds every event"
    assert ruled["writes"] == 18, "two events were written twice"
    calm = until_done(by_the_rule, EVENTS, [])
    assert calm["writes"] == 16, "a run that is not killed writes every event once"
    assert losing == 16, "as shipped only a kill between two batches loses nothing"
    print("OK")
