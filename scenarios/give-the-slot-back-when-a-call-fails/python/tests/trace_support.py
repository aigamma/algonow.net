"""The trace that the animation must replay, derived from the lesson files:
for each version what became of every request, the slots that were taken
while its call ran, and the slots that were still taken after it; and what
the practice variation counts."""
from slot_back import practice_answer, starter
from slot_back.solution import FAILS, LIMIT, REQUESTS, as_shipped, by_the_rule, model, serve


def watch(handle):
    """One version on the requests of the lesson. The call that is handed in looks at the count while it runs, which
    is the only moment at which the slot of a request that is answered can be seen."""
    store = {"limit": LIMIT, "taken": 0}
    seen, log, during, after = [], [], [], []

    def watched(request):
        seen.append(store["taken"])
        return model(request)

    for request in REQUESTS:
        del seen[:]
        outcome = "answered"
        try:
            if handle(store, request, watched) is None:
                outcome = "refused"
        except (TimeoutError, ConnectionError):
            outcome = "failed"
        log.append([request, outcome])
        during.append(seen[0] if seen else None)
        after.append(store["taken"])
    assert ([tuple(row) for row in log], after) == serve(handle, REQUESTS, model, LIMIT), "the watched run is the run of the lesson"
    return {"log": log, "during": during, "taken": after}


def derive_trace():
    counts, store = practice_answer.serve(practice_answer.REQUESTS, practice_answer.model, practice_answer.LIMIT)
    as_given, given_store = starter.serve(starter.REQUESTS, starter.model, starter.LIMIT)
    assert as_given == counts and given_store["taken"] == store["taken"] == 0, "the practice change only adds a count"
    return {"limit": LIMIT, "requests": list(REQUESTS), "fails": dict(FAILS),
            "versions": {"shipped": watch(as_shipped), "rule": watch(by_the_rule)},
            "practice": {"counts": counts, "timeouts": store["timeouts"], "taken": store["taken"], "shipped": given_store["timeouts"]}}
