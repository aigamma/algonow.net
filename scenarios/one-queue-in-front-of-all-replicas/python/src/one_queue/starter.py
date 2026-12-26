"""Practice: change one behavior of the worked example.

The worked example takes it that every replica is free from the second
0. Orbit starts a third replica when the load rises, and a new replica
needs twelve seconds to load the model. So the worked example hands the
third request, at the second 4, to a replica that is not there yet. In
this file serve takes a list, ready_at, with the second at which each
replica is ready. As the file is written, serve does not look at those
seconds. Change it so that no replica starts work before it is ready.

Hint: free_at can start as a copy of ready_at. list(ready_at) makes a new
list with the same numbers.

Expected: the third request goes to replica 1 and waits a second, the
new replica takes its first request at the second 12, and the longest
wait is 7 seconds where it was 5.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import sys

# When each replica is ready, in seconds. The third one is started when the
# load rises, and it needs twelve seconds to load the model.
READY_AT = [0, 0, 12]

# (the second a request arrives, the seconds of work it needs)
REQUESTS = [
    (0, 30), (2, 3), (4, 3), (6, 3), (8, 3), (10, 30),
    (12, 3), (14, 3), (16, 3), (18, 3), (20, 3), (22, 3),
]


def in_turn(turn, free_at):
    """What shipped: the replicas take turns, whatever they are doing."""
    return turn % len(free_at)


def first_free(turn, free_at):
    """The replica that is free first. Of several that are free at the
    same second, the one with the lowest number."""
    return min(range(len(free_at)), key=lambda replica: free_at[replica])


def serve(requests, ready_at, choose):
    """Your change goes here. As shipped every replica is taken to be free
    from the second 0, whenever it is ready."""
    free_at = [0] * len(ready_at)
    served = []
    for turn, (arrives, needs) in enumerate(requests):
        replica = choose(turn, free_at)
        start = max(arrives, free_at[replica])
        free_at[replica] = start + needs
        served.append((replica, start - arrives))
    return served


def waits(served):
    """The waits alone, in the order of the requests."""
    out = []
    for replica, wait in served:
        out.append(wait)
    return out


def told(pair):
    """A (replica, wait) in words, for the table."""
    replica, wait = pair
    return f"replica {replica}, waits {wait}"


if __name__ == "__main__":
    queued = serve(REQUESTS, READY_AT, first_free)
    got = queued[2]
    if got != (1, 1):
        print(f"NOT OK: at the second 4 the new replica is not ready, so the third request goes to replica 1 and waits a second; got {got!r}")
        sys.exit(1)
    if READY_AT != [0, 0, 12]:
        print(f"NOT OK: the list that is handed in must not be changed: it holds when the replicas are ready; got {READY_AT!r}")
        sys.exit(1)
    got = serve(REQUESTS, [12, 0, 0], first_free)[0]
    if got != (1, 0):
        print(f"NOT OK: the replicas keep their numbers: when replica 0 is the new one, the first request goes to replica 1; got {got!r}")
        sys.exit(1)

    before = serve(REQUESTS, [0, 0, 0], first_free)
    print(f"{len(REQUESTS)} requests, {len(READY_AT)} replicas that are ready at the seconds {READY_AT}")
    print(f"\n{'request':<9}{'arrives':<9}{'needs':<7}{'all ready from the start':<26}the third ready at 12")
    for number, (arrives, needs) in enumerate(REQUESTS):
        print(f"{number + 1:<9}{arrives:<9}{needs:<7}{told(before[number]):<26}{told(queued[number])}")
    print(f"\n{'':<26}{'mean wait':<11}longest wait")
    for name, served in [("all ready from the start", before), ("the third ready at 12", queued)]:
        all_waits = waits(served)
        print(f"{name:<26}{sum(all_waits) / len(all_waits):<11.2f}{max(all_waits)}")
    print("\nOK")
