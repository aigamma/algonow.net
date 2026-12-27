"""Give retries a budget that failures use up.

Orbit's gateway tries a failed call to the model backend again, up to
three times in all. For one call that fails by chance that is right. But
when the backend goes down, every request is tried three times: the
gateway sends three times the load to a backend that is already failing,
and that load keeps it down.

The rule: keep a count of tokens. A call that fails takes one token
away, and a call that succeeds gives half a token back, up to a maximum.
Send a retry only while the count is over half of the maximum. Count
every call, first tries and retries alike.

Run alone: python solution.py
"""

ATTEMPTS = 3          # a request is tried three times at the most
MAX_TOKENS = 4        # the budget when all is well
BACK = 0.5            # what a call that succeeds gives back

REQUESTS = ["r01", "r02", "r03", "r04", "r05", "r06", "r07", "r08", "r09", "r10",
            "r11", "r12", "r13", "r14", "r15", "r16", "r17", "r18", "r19", "r20"]
DOWN = ["r07", "r08", "r09", "r10", "r11", "r12", "r13", "r14"]   # the backend is down
ONCE = ["r03", "r18"]                                             # the first try fails by chance


def backend(request, attempt):
    """A stand-in for the model backend: True when the call is answered."""
    if request in DOWN:
        return False
    if request in ONCE and attempt == 1:
        return False
    return True


def settle(tokens, answered):
    """The budget after one call: half a token back for a call that was
    answered, never over the maximum, and one token less for a call that
    failed, never under zero."""
    if answered:
        return min(MAX_TOKENS, tokens + BACK)
    return max(0, tokens - 1)


def may_retry(tokens):
    """A retry is sent only while the budget is over half of its maximum."""
    return tokens > MAX_TOKENS / 2


def as_shipped(requests):
    """What shipped: a call that fails is tried again, up to ATTEMPTS
    times in all. The calls that were made: (request, try, answered)."""
    calls = []
    for request in requests:
        for attempt in range(1, ATTEMPTS + 1):
            answered = backend(request, attempt)
            calls.append((request, attempt, answered))
            if answered:
                break
    return calls


def by_the_rule(requests):
    """The rule: every call settles the budget, and a retry is sent only
    while the budget allows it. The calls that were made, each with the
    budget after it: (request, try, answered, tokens)."""
    calls, tokens = [], MAX_TOKENS
    for request in requests:
        attempt = 1
        while True:
            answered = backend(request, attempt)
            tokens = settle(tokens, answered)
            calls.append((request, attempt, answered, tokens))
            if answered or attempt == ATTEMPTS or not may_retry(tokens):
                break
            attempt += 1
    return calls


def summed(calls):
    """What a list of calls came to: the calls, the requests that were
    answered, and the calls for requests of the outage."""
    answered, outage = [], 0
    for call in calls:
        if call[2]:
            answered.append(call[0])
        if call[0] in DOWN:
            outage += 1
    return len(calls), answered, outage


def report(calls, count):
    """Two lines for one way of calling the backend."""
    made, answered, outage = summed(calls)
    print(f"  {made} calls for {count} requests; {len(answered)} answered, "
          f"{count - len(answered)} failed")
    print(f"  during the outage: {outage} calls for {len(DOWN)} requests")


if __name__ == "__main__":
    count = len(REQUESTS)
    print(f"{count} requests; the backend is down for {DOWN[0]} to {DOWN[-1]}, and "
          f"{' and '.join(ONCE)} fail once")
    print()
    shipped, ruled = as_shipped(REQUESTS), by_the_rule(REQUESTS)
    print("as shipped, a call that fails is tried again, up to 3 times in all")
    report(shipped, count)
    print("with the rule, a retry is sent only while the budget is over half")
    report(ruled, count)
    lost = []
    for request in summed(shipped)[1]:
        if request not in summed(ruled)[1]:
            lost.append(request)
    print(f"  not retried after the outage, and failed: {', '.join(lost)}")

    assert summed(shipped)[0] == 38 and summed(shipped)[2] == 24, "as shipped: three calls each"
    assert summed(ruled)[0] == 22 and summed(ruled)[2] == 9, "one retry in the outage"
    assert "r03" in summed(ruled)[1], "a call that fails by chance is still tried again"
    assert lost == ["r18"], "the price: one retry that would have helped is not sent"
    assert settle(4, True) == 4 and settle(0, False) == 0, "the budget stays in its range"
    assert may_retry(2.5) and not may_retry(2), "over half, and not at half"
    print("OK")
