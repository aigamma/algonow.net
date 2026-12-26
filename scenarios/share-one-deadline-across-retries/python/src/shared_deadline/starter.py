"""Practice: change one behavior of the worked example.

With the shared deadline, a request that cannot be answered in time ends
with nothing at the deadline. Orbit can do better: a short fallback answer
takes 300 ms to produce. Write run_with_fallback: the attempts share the
deadline minus a reserve, and when none of them answers, the fallback takes
the reserve, so that the request still ends inside the deadline.

Hint: run_with_deadline already does the work, if it is given a deadline
that is shorter by the reserve. When its outcome is "answered", return what
it returned. When it is not, return a dictionary with the outcome
"fallback", its elapsed time plus the reserve, and its log.

Expected: the request with a model that is down ends with a fallback at
3,000 ms, where it gave up at 3,000 ms with nothing.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import sys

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


RESERVE = 300                           # ms that the fallback answer takes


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


def run_with_fallback(attempts, deadline, reserve):
    """Your change goes here. As shipped it is the shared deadline of the
    worked example, with no room for a fallback."""
    return run_with_deadline(attempts, deadline)


if __name__ == "__main__":
    down = run_with_fallback(REQUESTS["down"], DEADLINE, RESERVE)
    if down["outcome"] != "fallback" or down["elapsed"] != DEADLINE:
        print(f"NOT OK: with the model down, the request ends with a fallback at {DEADLINE:,} ms; got {down['outcome']} at {down['elapsed']:,} ms")
        print("Give the attempts the deadline minus the reserve, and add the reserve when none of them answers.")
        sys.exit(1)
    for start, end, _ in down["log"]:
        if end > DEADLINE - RESERVE:
            print(f"NOT OK: every attempt has to end by {DEADLINE - RESERVE:,} ms to leave room for the fallback; one ends at {end:,} ms")
            sys.exit(1)
    healthy = run_with_fallback(REQUESTS["healthy"], DEADLINE, RESERVE)
    if healthy != run_with_deadline(REQUESTS["healthy"], DEADLINE):
        print(f"NOT OK: a request that is answered at once needs no fallback; got {healthy['outcome']} at {healthy['elapsed']:,} ms")
        sys.exit(1)
    early = run_with_fallback(REQUESTS["down"], 12000, RESERVE)
    if early["elapsed"] != 9700:
        print(f"NOT OK: with a deadline of 12,000 ms the four attempts are used up at 9,400 ms, and the fallback follows at 9,700 ms; got {early['elapsed']:,} ms")
        sys.exit(1)

    fallbacks = nothing = lost = 0
    print(f"a deadline of {DEADLINE:,} ms, of which {RESERVE} ms are kept for a fallback answer")
    print(f"{'request':<25}{'the deadline alone':<24}with the reserve")
    for name, attempts in REQUESTS.items():
        plain = run_with_deadline(attempts, DEADLINE)
        kept = run_with_fallback(attempts, DEADLINE, RESERVE)
        fallbacks += kept["outcome"] == "fallback"
        nothing += plain["outcome"] == "gave up"
        lost += plain["outcome"] == "answered" and kept["outcome"] == "fallback"
        print(f"{name:<25}{plain['outcome']:<9} at {plain['elapsed']:>5,} ms   {kept['outcome']:<9} at {kept['elapsed']:>5,} ms")
    print(f"{fallbacks} requests end with a fallback where {nothing} ended with nothing; {lost} of them had a real answer without the reserve")
    print("\nOK")
