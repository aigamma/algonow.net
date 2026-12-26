"""Worked example: hold requests in one queue in front of all replicas.

Orbit serves its model from three replicas, and the balancer hands out
requests in turn: the first to replica 0, the next to replica 1, and so
on. Most requests need three seconds, and a few are long generations of
half a minute. In turn does not look at what a replica is doing. So a
short request was handed to a replica in the middle of a long one, and it
waited 24 seconds while another replica stood idle. This file holds the
requests in one queue, and a request goes to the replica that is free
first.

Input: twelve requests, each with the second it arrives and the seconds
of work it needs, inline, and three replicas.
Output: for each request its replica and its wait, in turn and from one
queue; then the mean and the longest wait each way.
Run alone: python solution.py
"""

REPLICAS = 3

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


def serve(requests, replicas, choose):
    """Give each request, in the order of arrival, to the replica that
    `choose` names. A replica works on one request at a time. Returns a
    (replica, wait) for each request.

    With first_free this is what one queue in front of all replicas does.
    The function knows when each replica will be free, because it knows
    how long every request takes. A real queue does not need to know: it
    holds a request until a replica reports that it is free."""
    free_at = [0] * replicas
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
    shipped = serve(REQUESTS, REPLICAS, in_turn)
    queued = serve(REQUESTS, REPLICAS, first_free)
    print(f"{len(REQUESTS)} requests, {REPLICAS} replicas; a replica works on one request at a time")

    print(f"\n{'request':<9}{'arrives':<9}{'needs':<7}{'in turn':<22}one queue")
    for number, (arrives, needs) in enumerate(REQUESTS):
        print(f"{number + 1:<9}{arrives:<9}{needs:<7}{told(shipped[number]):<22}{told(queued[number])}")

    print(f"\n{'':<11}{'mean wait':<11}{'longest wait':<14}all waits together")
    for name, served in [("in turn", shipped), ("one queue", queued)]:
        all_waits = waits(served)
        print(f"{name:<11}{sum(all_waits) / len(all_waits):<11.2f}{max(all_waits):<14}{sum(all_waits)} seconds")

    assert shipped[3] == (0, 24), "in turn the fourth request goes to replica 0, which is busy for 24 more seconds"
    assert queued[3] == (1, 0), "from one queue it goes to replica 1, which has been free for a second"
    assert max(waits(queued)) == 5 and sum(waits(shipped)) == 108
    assert serve(REQUESTS, 1, in_turn) == serve(REQUESTS, 1, first_free), "with one replica there is nothing to choose"
    print("\nOK")
