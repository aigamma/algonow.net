"""Worked example: finish the requests in flight before the process
exits.

Orbit puts a new version of its model server in place several times a
day. The old process was told to stop, and it exited at once. Every
request that it was answering at that moment was cut off: a user who
was reading a streamed answer saw it end in the middle of a sentence.
This file drains first. After the signal the process takes no new
request, lets the ones in flight finish, and exits when none is left,
or when a period of grace is over, whichever comes first.

Input: eight requests, each with the second it arrives and the seconds
its answer takes, the second of the signal to stop, and the grace. All
inline.
Output: what happens to each request both ways, when the process
exits, and how many requests are cut off.
Run alone: python solution.py
"""

# a request: (the second it arrives, the seconds its answer takes)
REQUESTS = [(0, 12), (5, 8), (9, 20), (14, 4), (16, 30), (18, 60), (22, 6), (26, 10)]
STOP = 20       # the second of the signal to stop
GRACE = 30      # the seconds that the process may go on after the signal


def at_once(request, stop):
    """What shipped: what happens to a request when the process exits
    at the signal."""
    arrives, takes = request
    if arrives >= stop:
        return "sent elsewhere"
    if arrives + takes <= stop:
        return "finished"
    return f"cut off at {stop}"


def drained(request, stop, grace):
    """What happens to a request when the process drains first: a
    request in flight may finish, as long as it ends within the grace."""
    arrives, takes = request
    if arrives >= stop:
        return "sent elsewhere"
    if arrives + takes <= stop + grace:
        return "finished"
    return f"cut off at {stop + grace}"


def exit_second(requests, stop, grace):
    """The second at which the process exits: when the last request in
    flight has ended, and at the end of the grace at the latest."""
    last = stop
    for arrives, takes in requests:
        if arrives < stop:
            last = max(last, min(arrives + takes, stop + grace))
    return last


def cut_off(outcomes):
    """How many of these outcomes are a request that was cut off."""
    count = 0
    for outcome in outcomes:
        if outcome.startswith("cut off"):
            count += 1
    return count


if __name__ == "__main__":
    print(f"{len(REQUESTS)} requests, a signal to stop at second {STOP},",
          f"and {GRACE} seconds of grace\n")
    print(f"{'arrives':<9}{'takes':<7}{'ends':<6}{'as shipped':<16}with a drain")
    shipped, ruled = [], []
    for request in REQUESTS:
        arrives, takes = request
        shipped.append(at_once(request, STOP))
        ruled.append(drained(request, STOP, GRACE))
        print(f"{arrives:<9}{takes:<7}{arrives + takes:<6}{shipped[-1]:<16}{ruled[-1]}")

    print(f"\nas shipped: the process exits at second {exit_second(REQUESTS, STOP, 0)};",
          f"requests cut off: {cut_off(shipped)}")
    print(f"with a drain: the process exits at second {exit_second(REQUESTS, STOP, GRACE)};",
          f"requests cut off: {cut_off(ruled)}")

    for request, before, after in zip(REQUESTS, shipped, ruled):
        assert before == drained(request, STOP, 0), "with no grace a drain is what shipped"
        changed = before != after
        assert not changed or before.startswith("cut off"), "a drain changes only cut requests"
    assert cut_off(ruled) < cut_off(shipped), "fewer requests are cut off with a drain"
    assert exit_second(REQUESTS, STOP, 1000) == 78, "with grace to spare: the last end"
    assert exit_second([(0, 5)], STOP, GRACE) == STOP, "nothing in flight: exit at the signal"
    print("\nOK")
