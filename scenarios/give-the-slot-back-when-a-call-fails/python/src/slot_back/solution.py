"""Give the slot back when a call fails.

Orbit's gateway lets at most three calls to the model run at once: more
would only wait for the GPU. It counts the slots that are taken. A request
takes a slot before its call and gives it back after it. As shipped, the
slot was given back on the line after the call, and a call that raises an
error never reaches that line. Every failed call cost one slot. After the
third, the gateway refused every request, with no call running.

The rule: take the slot, do the call inside try, and give the slot back
in finally. finally runs when the call returns and when it raises, and
the error still goes on to the caller.

Run alone: python solution.py
"""

LIMIT = 3
REQUESTS = ["r01", "r02", "r03", "r04", "r05", "r06", "r07", "r08", "r09", "r10"]
# the calls that fail, and how; the stand-in below reads this
FAILS = {"r02": "timeout", "r05": "reset", "r07": "timeout"}


def model(request):
    """A stand-in for the call to the model: it answers, or it raises."""
    kind = FAILS.get(request)
    if kind == "timeout":
        raise TimeoutError(f"{request}: no answer in time")
    if kind == "reset":
        raise ConnectionError(f"{request}: the connection was closed")
    return f"answer to {request}"


def as_shipped(store, request, call):
    """What shipped: the slot is given back on the line after the call. A
    call that raises never reaches that line. None when no slot is free."""
    if store["taken"] >= store["limit"]:
        return None
    store["taken"] += 1
    answer = call(request)
    store["taken"] -= 1
    return answer


def by_the_rule(store, request, call):
    """The rule: the slot is taken before try and given back in finally,
    whatever the call does. None when no slot is free."""
    if store["taken"] >= store["limit"]:
        return None
    store["taken"] += 1
    try:
        return call(request)
    finally:
        store["taken"] -= 1


def serve(handle, requests, call, limit):
    """Send the requests through, one after another. What became of each,
    and the slots that were still taken after each."""
    store = {"limit": limit, "taken": 0}
    log, taken = [], []
    for request in requests:
        outcome = "answered"
        try:
            if handle(store, request, call) is None:
                outcome = "refused"
        except (TimeoutError, ConnectionError):
            outcome = "failed"
        log.append((request, outcome))
        taken.append(store["taken"])
    return log, taken


def those(log, wanted):
    """The requests that had this outcome."""
    names = []
    for request, outcome in log:
        if outcome == wanted:
            names.append(request)
    return names


def listed(names):
    """A count with the names behind it: 3 (r08 r09 r10), or just 0."""
    if not names:
        return "0"
    return f"{len(names)} ({' '.join(names)})"


if __name__ == "__main__":
    print(f"{LIMIT} slots, {len(REQUESTS)} requests one after another; "
          f"the calls of {', '.join(FAILS)} fail")
    results = {}
    for label, handle in (("as shipped", as_shipped), ("with the rule", by_the_rule)):
        log, taken = serve(handle, REQUESTS, model, LIMIT)
        results[label] = (log, taken)
        line = ""
        for number in taken:
            line += f" {number}"
        print()
        print(label)
        print(f"  slots taken after each request:{line}")
        print(f"  answered {len(those(log, 'answered'))}, failed {listed(those(log, 'failed'))}, "
              f"refused {listed(those(log, 'refused'))}")
        print(f"  slots taken at the end, with no call running: {taken[-1]}")

    shipped_log, shipped_taken = results["as shipped"]
    rule_log, rule_taken = results["with the rule"]
    assert shipped_taken[-1] == LIMIT, "as shipped every slot is lost in the end"
    assert those(shipped_log, "refused") == ["r08", "r09", "r10"], "and the last three are refused"
    assert rule_taken == [0] * len(REQUESTS), "with the rule no slot stays taken"
    assert those(rule_log, "refused") == [], "with the rule nothing is refused"
    assert those(rule_log, "failed") == those(shipped_log, "failed"), "the error still arrives"
    assert len(those(rule_log, "answered")) == 7, "and seven requests are answered"
    print("OK")
