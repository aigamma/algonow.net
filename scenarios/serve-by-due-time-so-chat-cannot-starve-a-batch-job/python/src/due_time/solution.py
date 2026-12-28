"""Serve by due time, so that chat cannot starve a batch job.

Orbit's model gateway has one model slot. It serves chat before
embedding jobs, and those before batch jobs. When chat comes as fast as
the slot can serve it, a batch job waits for as long as chat keeps
coming: the kind alone decides, and how long a request has waited
counts for nothing.

The rule: every kind has a patience in seconds. A request is due at the
second it comes plus the patience of its kind, and the slot serves the
request that is due first. A later request goes ahead of a batch job
only if it came less than that patience after it.

Run alone: python solution.py
"""
import heapq

LEVEL = {"chat": 0, "embed": 1, "batch": 2}       # as shipped: the lower level goes first
PATIENCE = {"chat": 0, "embed": 4, "batch": 8}    # seconds for which later requests go first

REQUESTS = [
    {"id": "c1", "at": 0, "kind": "chat", "work": 2},
    {"id": "b1", "at": 1, "kind": "batch", "work": 4},
    {"id": "c2", "at": 2, "kind": "chat", "work": 2},
    {"id": "e1", "at": 3, "kind": "embed", "work": 2},
    {"id": "c3", "at": 4, "kind": "chat", "work": 2},
    {"id": "c4", "at": 6, "kind": "chat", "work": 2},
    {"id": "c5", "at": 8, "kind": "chat", "work": 2},
    {"id": "c6", "at": 10, "kind": "chat", "work": 2},
    {"id": "c7", "at": 12, "kind": "chat", "work": 2},
    {"id": "c8", "at": 14, "kind": "chat", "work": 2},
]


def level(request):
    """As shipped: the key of a request is the level of its kind."""
    return LEVEL[request["kind"]]


def due(request):
    """The second at which a request is due: the second it comes, plus
    the patience of its kind."""
    return request["at"] + PATIENCE[request["kind"]]


def served(requests, key):
    """The second at which each request starts, by id and in the order
    in which one slot serves them. A request waits in a heap under its
    key, and between equal keys the one that came first goes first."""
    for before, after in zip(requests, requests[1:]):
        if after["at"] < before["at"]:
            raise ValueError(f"{after['id']} comes before {before['id']} and stands behind it")
    waiting = []
    starts = {}
    clock = 0
    place = 0
    while place < len(requests) or waiting:
        if not waiting:
            clock = max(clock, requests[place]["at"])
        while place < len(requests) and requests[place]["at"] <= clock:
            heapq.heappush(waiting, (key(requests[place]), place, requests[place]))
            place += 1
        request = heapq.heappop(waiting)[-1]
        if request["id"] in starts:
            raise ValueError(f"two requests have the id {request['id']}")
        starts[request["id"]] = clock
        clock += request["work"]
    return starts


def longest(requests, starts, kind):
    """The longest wait of a request of one kind, in seconds."""
    found = 0
    for request in requests:
        if request["kind"] == kind:
            found = max(found, starts[request["id"]] - request["at"])
    return found


if __name__ == "__main__":
    old = served(REQUESTS, level)
    new = served(REQUESTS, due)
    print(f"{'':<27}{'as shipped':>15}{'with the rule':>22}")
    print(f"{'request':<9}{'kind':<6}{'comes':>5}{'work':>6}{'starts':>9}{'waits':>7}"
          f"{'due':>7}{'starts':>8}{'waits':>7}")
    for request in REQUESTS:
        name, at = request["id"], request["at"]
        print(f"{name:<9}{request['kind']:<6}{at:>5}{request['work']:>6}{old[name]:>9}"
              f"{old[name] - at:>7}{due(request):>7}{new[name]:>8}{new[name] - at:>7}")
    print()
    print(f"as shipped the order is:    {' '.join(old)}")
    print(f"with the rule the order is: {' '.join(new)}")
    for name, starts in (("as shipped", old), ("with the rule", new)):
        waits = []
        for kind in LEVEL:
            waits.append(f"{kind} {longest(REQUESTS, starts, kind)} s")
        print(f"{name} the longest waits are: {', '.join(waits)}")
    more = list(REQUESTS)
    for number in range(9, 17):
        more.append({"id": f"c{number}", "at": 2 * number - 2, "kind": "chat", "work": 2})
    late_old = longest(more, served(more, level), "batch")
    late_new = longest(more, served(more, due), "batch")
    print(f"with 8 more chat requests the batch job waits {late_old} s as shipped, "
          f"and {late_new} s with the rule")

    assert late_new == longest(REQUESTS, new, "batch") < late_old, "what comes later holds it up"
    assert len(REQUESTS) == 10 and len(more) == 18, "the copy of the list grows alone"
    long = {"id": "long", "at": 0, "kind": "chat", "work": 9}
    job = {"id": "job", "at": 0, "kind": "batch", "work": 3}
    soon = {"id": "talk", "at": 7, "kind": "chat", "work": 1}
    late = {"id": "talk", "at": 8, "kind": "chat", "work": 1}
    assert list(served([long, job, soon], due)) == ["long", "talk", "job"], "inside the patience"
    assert served([long, job, late], due) == {"long": 0, "job": 9, "talk": 12}, "at its end"
    assert list(served([long, job, late], level)) == ["long", "talk", "job"], "the kind alone"
    assert served([late], due) == {"talk": 8}, "an idle slot waits for the next request"
    print("OK")
