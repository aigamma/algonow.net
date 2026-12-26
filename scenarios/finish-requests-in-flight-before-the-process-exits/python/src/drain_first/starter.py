"""Practice: change one behavior of the worked example.

The balancer does not learn at once that a process is draining. For a
few seconds after the signal it goes on sending requests there. As the
file is written, the process refuses them, and each one is an error
for a user. Change drained so that a request which arrives within
NOTICE seconds of the signal is taken and treated like a request in
flight: it may finish, as long as it ends within the grace, and the
grace still counts from the signal. From NOTICE seconds on, requests
are sent elsewhere. The notice is shorter than the grace.

Hint: leave out the branch that refuses. The two branches that are
left already say what happens to a request that was taken.

Expected: requests refused: 0; requests cut off: 1.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import sys

# a request: (the second it arrives, the seconds its answer takes)
REQUESTS = [(0, 12), (5, 8), (9, 20), (14, 4), (16, 30), (18, 60), (22, 6), (26, 10)]
STOP = 20       # the second of the signal to stop
GRACE = 30      # the seconds that the process may go on after the signal
NOTICE = 5      # the seconds that the balancer goes on sending after the signal


def drained(request, stop, grace, notice):
    """Your change goes here. As shipped: no request is taken after the
    signal, although the balancer goes on sending for `notice` seconds."""
    arrives, takes = request
    if arrives >= stop + notice:
        return "sent elsewhere"
    if arrives >= stop:
        return "refused"
    if arrives + takes <= stop + grace:
        return "finished"
    return f"cut off at {stop + grace}"


def cut_off(outcomes):
    """How many of these outcomes are a request that was cut off."""
    count = 0
    for outcome in outcomes:
        if outcome.startswith("cut off"):
            count += 1
    return count


if __name__ == "__main__":
    got = drained((22, 6), 20, 30, 5)
    if got != "finished":
        print(f"NOT OK: a request that arrives 2 seconds after the signal is taken: 'finished'; got {got!r}")
        sys.exit(1)
    got = drained((25, 6), 20, 30, 5)
    if got != "sent elsewhere":
        print(f"NOT OK: at 5 seconds the balancer has stopped sending: 'sent elsewhere'; got {got!r}")
        sys.exit(1)
    got = drained((24, 40), 20, 30, 5)
    if got != "cut off at 50":
        print(f"NOT OK: the grace counts from the signal for every request: 'cut off at 50'; got {got!r}")
        sys.exit(1)

    print(f"{len(REQUESTS)} requests, a signal to stop at second {STOP}, {GRACE} seconds of grace,")
    print(f"and a balancer that goes on sending for {NOTICE} seconds\n")
    print(f"{'arrives':<9}{'takes':<7}{'ends':<6}with a drain")
    outcomes = []
    for request in REQUESTS:
        arrives, takes = request
        outcomes.append(drained(request, STOP, GRACE, NOTICE))
        print(f"{arrives:<9}{takes:<7}{arrives + takes:<6}{outcomes[-1]}")
    print(f"\nrequests refused: {outcomes.count('refused')}; requests cut off: {cut_off(outcomes)}")
    print("\nOK")
