"""Worked example: give retries one deadline to share.

Orbit's API promises an answer within 3 seconds, and the gateway cuts the
connection at 3,000 ms. The model client retries a call that times out, up
to four attempts, each with its own timeout of 2,000 ms and a wait before
the next one. So a request could stay busy for 9.4 seconds, long after its
caller had gone: model calls that nobody would read, made while the model
was already slow. This file gives all the attempts of a request one
deadline to share.

Input: for four requests, how long the model would take to answer each
attempt, in milliseconds, inline. The clock is a number that the code moves
forward, so the file runs at once and gives the same result every time.
Output: for each request, how it ends as shipped and with the deadline, and
how much of the work came after the deadline.
Run alone: python solution.py
"""

ATTEMPT_TIMEOUT = 2000                  # ms that one attempt may take
FIRST_WAIT = 200                        # ms to wait after the first attempt that timed out; each later wait is twice as long
DEADLINE = 3000                         # ms after which nobody is waiting for the answer
# How long the model would take to answer the first attempt, the second, and
# so on, in ms. The client makes four attempts at most. 60000 stands for a
# model that is down.
REQUESTS = {
    "healthy": [600],
    "slow, then fast": [5000, 700],
    "slow twice, then fast": [5000, 5000, 500],
    "down": [60000, 60000, 60000, 60000],
}


def run_shipped(attempts):
    """What shipped: every attempt gets the full timeout, and nothing looks
    at how long the request has been running."""
    clock = 0
    log = []
    for number, needed in enumerate(attempts):
        if needed <= ATTEMPT_TIMEOUT:
            log.append((clock, clock + needed, "answered"))
            return {"outcome": "answered", "elapsed": clock + needed, "log": log}
        log.append((clock, clock + ATTEMPT_TIMEOUT, "timed out"))
        clock += ATTEMPT_TIMEOUT
        if number < len(attempts) - 1:
            clock += FIRST_WAIT * 2 ** number
    return {"outcome": "gave up", "elapsed": clock, "log": log}


def run_with_deadline(attempts, deadline):
    """All attempts share one deadline. An attempt gets no more time than
    is left, a wait is cut to what is left, and no attempt starts once
    nothing is left."""
    clock = 0
    log = []
    for number, needed in enumerate(attempts):
        left = deadline - clock
        if left <= 0:
            break
        timeout = min(ATTEMPT_TIMEOUT, left)
        if needed <= timeout:
            log.append((clock, clock + needed, "answered"))
            return {"outcome": "answered", "elapsed": clock + needed, "log": log}
        log.append((clock, clock + timeout, "timed out"))
        clock += timeout
        if number < len(attempts) - 1:
            clock += min(FIRST_WAIT * 2 ** number, deadline - clock)
    return {"outcome": "gave up", "elapsed": clock, "log": log}


def in_time(run, deadline):
    """True when a run ended with an answer while its caller was still waiting."""
    return run["outcome"] == "answered" and run["elapsed"] <= deadline


def late_work(run, deadline):
    """The ms that the attempts of a run spent working after the deadline."""
    late = 0
    for start, end, _ in run["log"]:
        late += max(0, end - max(start, deadline))
    return late


if __name__ == "__main__":
    kept_shipped = kept_shared = late_shipped = late_shared = 0
    print(f"a deadline of {DEADLINE:,} ms, attempts of up to {ATTEMPT_TIMEOUT:,} ms")
    for name, attempts in REQUESTS.items():
        shipped = run_shipped(attempts)
        shared = run_with_deadline(attempts, DEADLINE)
        kept_shipped += in_time(shipped, DEADLINE)
        kept_shared += in_time(shared, DEADLINE)
        late_shipped += late_work(shipped, DEADLINE)
        late_shared += late_work(shared, DEADLINE)
        print(name)
        for label, run in (("as shipped:", shipped), ("with the deadline:", shared)):
            print(f"  {label:<19}{run['outcome']:<9} at {run['elapsed']:>5,} ms   attempts: {len(run['log'])}   work after the deadline: {late_work(run, DEADLINE):>5,} ms")
    print(f"\nanswers in time: {kept_shipped} of {len(REQUESTS)} as shipped, {kept_shared} of {len(REQUESTS)} with the deadline")
    print(f"work after the deadline: {late_shipped:,} ms as shipped, {late_shared} ms with the deadline")

    assert run_with_deadline(REQUESTS["slow, then fast"], DEADLINE) == run_shipped(REQUESTS["slow, then fast"]), "an answer that comes in time is not changed"
    assert run_shipped(REQUESTS["down"])["elapsed"] == 9400
    assert kept_shared == kept_shipped and late_shared == 0
    print("\nOK")
