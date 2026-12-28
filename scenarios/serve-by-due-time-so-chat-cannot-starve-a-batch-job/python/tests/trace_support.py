"""The trace that the animation must replay, derived from the lesson files:
the kinds with their level and their patience; for each request the second it comes, its work, its due time, and the
second at which it starts as shipped and with the rule; the order of service
and the longest wait of each kind both ways; the request that waits longest
as shipped, and its wait when more requests come later; then both versions
of the practice variation. And, for the port of the functions that the
animation runs on, what Python gives for other requests."""
import random

from due_time import practice_answer, solution, starter

# The requests that come later in the worked example: eight more chat requests, one every two seconds.
MORE = [{"id": f"c{number}", "at": 2 * number - 2, "kind": "chat", "work": 2} for number in range(9, 17)]


def r(name, at, kind, work, patience=None):
    """A request, written short."""
    request = {"id": name, "at": at, "kind": kind, "work": work}
    if patience is not None:
        request["patience"] = patience
    return request


# Requests made by hand, each list for one purpose: no request, one request, one that comes late to an idle slot,
# two that come together, a tie of due times, a chat request just inside and just outside the patience of a batch
# job, a slot that falls idle between requests, work of nothing, a time that is not whole, a time before second 0,
# requests in the wrong order, two requests with one id, a kind that is none, requests that lack a field, and a
# request without an arrival in front of two that are in the wrong order.
BY_HAND = [[], [r("a", 0, "chat", 3)], [r("late", 5, "batch", 1)], [r("x", 0, "batch", 3), r("y", 0, "chat", 1)], [r("x", 0, "chat", 1), r("y", 0, "batch", 3)], [r("x", 0, "embed", 2), r("y", 0, "embed", 1), r("z", 0, "embed", 3)],
           [r("long", 0, "chat", 9), r("job", 0, "batch", 3), r("talk", 7, "chat", 1)], [r("long", 0, "chat", 9), r("job", 0, "batch", 3), r("talk", 8, "chat", 1)], [r("long", 0, "chat", 9), r("job", 0, "batch", 3), r("talk", 9, "chat", 1)],
           [r("long", 0, "chat", 9), r("e", 1, "embed", 2), r("job", 1, "batch", 3), r("talk", 5, "chat", 1), r("more", 6, "chat", 1)], [r("a", 0, "chat", 1), r("b", 4, "batch", 2), r("c", 5, "chat", 1), r("d", 9, "embed", 1)],
           [r("a", 0, "chat", 0), r("b", 0, "batch", 0), r("c", 0, "chat", 2)], [r("a", 0.5, "batch", 1.5), r("b", 1.25, "chat", 0.5), r("c", 1.75, "embed", 0.25)], [r("a", -3, "batch", 2), r("b", -1, "chat", 1)],
           [r("a", 3, "chat", 1), r("b", 2, "chat", 1)], [r("a", 0, "chat", 1), r("b", 2, "chat", 1), r("c", 1, "batch", 1)], [r("a", 0, "chat", 1), r("a", 1, "batch", 1)], [r("a", 0, "chat", 4), r("b", 1, "batch", 1), r("b", 2, "chat", 1), r("c", 3, "chat", 1)],
           [r("a", 0, "voice", 1)], [r("a", 0, "chat", 1), r("b", 5, "voice", 1)], [r("a", 0, "chat", 1), r("b", 0, "Chat", 1)], [{"id": "a", "kind": "chat", "work": 1}], [{"id": "a", "at": 0, "work": 1}], [{"id": "a", "at": 0, "kind": "chat"}],
           [{"at": 0, "kind": "chat", "work": 1}], [r("a", 0, "chat", 1), {"id": "b", "kind": "chat", "work": 1}], [r("a", 5, "chat", 1), {"id": "b", "kind": "chat", "work": 1}, r("c", 9, "chat", 1), r("d", 3, "chat", 1)], [r("a", 0, "batch", 30), r("b", 1, "embed", 1), r("c", 6, "chat", 1), r("d", 10, "chat", 1), r("e", 30, "chat", 1)],
           [r("constructor", 0, "batch", 2), r("toString", 0, "chat", 1), r("7", 1, "chat", 1), r("3", 1, "embed", 1)]]
# Requests of the practice variation made by hand: a patience of its own that is shorter and one that is longer
# than that of the kind, one of nothing, one on every request, none at all, and one on a request of no known kind.
OWN = [[r("x", 1, "batch", 1, 2)], [r("x", 5, "batch", 1, 0)], [r("x", 4, "chat", 1, 20)], [r("x", 3, "embed", 1)], [r("long", 0, "chat", 9), r("job", 0, "batch", 3, 2), r("talk", 1, "chat", 1), r("more", 3, "chat", 1)],
       [r("long", 0, "chat", 9), r("slow", 1, "chat", 1, 30), r("job", 2, "batch", 3), r("e", 3, "embed", 1, 0)], [r("a", 0, "chat", 2, 5), r("b", 0, "embed", 2, 5), r("c", 0, "batch", 2, 5)], [r("a", 0, "voice", 1, 3)],
       [r("a", 0, "chat", 5), r("b", 1, "batch", 1, 1.5), r("c", 2, "chat", 1, 0.25)], [r("a", 0, "chat", 4), r("b", 1, "batch", 1, -1), r("c", 1, "chat", 1)], []]


def tried(key, requests, module=solution):
    """The starts that the served of a lesson file gives under a key, as pairs in the order of service, or the name
    of its error."""
    try:
        return [[name, start] for name, start in module.served(requests, key).items()]
    except (ValueError, KeyError) as error:
        return {"error": type(error).__name__}


def waits_of(requests, starts):
    """The longest wait of each kind."""
    return {kind: solution.longest(requests, starts, kind) for kind in solution.LEVEL}


def derive_trace():
    requests = solution.REQUESTS
    old = solution.served(requests, solution.level)
    new = solution.served(requests, solution.due)
    rows = [{"id": request["id"], "kind": request["kind"], "at": request["at"], "work": request["work"], "due": solution.due(request), "shipped": old[request["id"]], "rule": new[request["id"]]} for request in requests]
    job = max(requests, key=lambda request: old[request["id"]] - request["at"])
    more = requests + MORE
    late_old = solution.served(more, solution.level)
    late_new = solution.served(more, solution.due)
    practice = []
    as_shipped = starter.served(starter.REQUESTS, starter.due)
    answered = practice_answer.served(practice_answer.REQUESTS, practice_answer.due)
    for request in starter.REQUESTS:
        if "patience" in request:
            practice.append({"id": request["id"], "patience": request["patience"], "shipped": as_shipped[request["id"]] - request["at"], "answer": answered[request["id"]] - request["at"]})
    kinds = [{"kind": kind, "level": solution.LEVEL[kind], "patience": solution.PATIENCE[kind]} for kind in solution.LEVEL]
    return {"kinds": kinds, "requests": rows, "order": {"shipped": list(old), "rule": list(new)}, "longest": {"shipped": waits_of(requests, old), "rule": waits_of(requests, new)}, "end": max(row["shipped"] + row["work"] for row in rows),
            "job": job["id"], "more": {"count": len(MORE), "shipped": late_old[job["id"]] - job["at"], "rule": late_new[job["id"]] - job["at"]}, "practice": practice}


def derive_serving():
    """What Python gives, for the port to be held against: the starts as shipped and with the rule for requests
    made by hand, with the name of the error where there is one; both versions of the practice variation for
    requests with a patience of their own; and 60 seeded lists of requests with their starts all four ways."""
    rng = random.Random(1640)
    seeded = []
    for number in range(60):
        clock = 0
        requests = []
        for place in range(rng.randint(1, 14)):
            clock += rng.choice((0, 1, 1, 2, 3))
            request = r(f"r{place}", clock, rng.choice(("chat", "chat", "embed", "batch")), rng.randint(2, 6))
            if number % 2 and rng.random() < 0.4:
                request["patience"] = rng.choice((0, 1, 2, 5, 12, 30))
            requests.append(request)
        seeded.append([requests, tried(solution.level, requests), tried(solution.due, requests), tried(starter.due, requests, starter), tried(practice_answer.due, requests, practice_answer)])
    return {"by_hand": [[requests, tried(solution.level, requests), tried(solution.due, requests)] for requests in BY_HAND], "seeded": seeded,
            "own": [[requests, tried(starter.due, requests, starter), tried(practice_answer.due, requests, practice_answer)] for requests in OWN]}
