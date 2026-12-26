"""Practice: change one behavior of the worked example.

Turns keep the small tenants fast, but the queue itself has no end: a
batch job that sends ten thousand requests has ten thousand of them
waiting. In this file serve asks admit before it lets a request into
the queue. As the file is written, admit lets every request in. Change
it so that a tenant can have at most cap requests waiting: one more is
refused, and the sender can try again later. The requests of other
tenants do not count.

Hint: go through the waiting requests and count the ones of this tenant.
Each waiting request is (the tick it arrived, its tenant, its number).

Expected: of the eight requests of acme, five are let in and three are
refused, and the queue is empty after the tick 7.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import sys

CAP = 5     # the most requests that one tenant may have waiting

# (the tick a request arrives, the tenant that sent it), in the order of arrival
REQUESTS = [
    (0, "acme"), (0, "acme"), (0, "acme"), (0, "acme"), (0, "acme"), (0, "acme"), (0, "acme"), (0, "acme"),
    (1, "bolt"), (2, "core"), (4, "bolt"),
]


def take_turns(waiting, last_served):
    """The place of the first waiting request of the tenant that was
    served longest ago. A tenant that has not been served at all goes
    before any that has, and of several such tenants the one whose
    request came first."""
    best = 0
    for place in range(1, len(waiting)):
        if last_served.get(waiting[place][1], -1) < last_served.get(waiting[best][1], -1):
            best = place
    return best


def admit(waiting, tenant, cap):
    """Your change goes here. As shipped every request is let in."""
    return True


def serve(requests, choose, cap):
    """Serve one request in each tick, as in the worked example. A request
    that admit does not let in is refused. Returns for each request the
    tick in which it is served, or None, and the numbers of the requests
    that were refused."""
    waiting = []
    last_served = {}
    served_at = [None] * len(requests)
    refused = []
    arrived = 0
    tick = 0
    while arrived < len(requests) or waiting:
        while arrived < len(requests) and requests[arrived][0] <= tick:
            if admit(waiting, requests[arrived][1], cap):
                waiting.append((requests[arrived][0], requests[arrived][1], arrived))
            else:
                refused.append(arrived)
            arrived += 1
        if waiting:
            arrives, tenant, number = waiting.pop(choose(waiting, last_served))
            served_at[number] = tick
            last_served[tenant] = tick
        tick += 1
    return served_at, refused

if __name__ == "__main__":
    five = [(0, "acme", 0), (0, "acme", 1), (0, "acme", 2), (0, "acme", 3), (0, "acme", 4)]
    got = admit(five, "acme", 5)
    if got is not False:
        print(f"NOT OK: a tenant with 5 requests waiting gets the next one refused; got {got!r}")
        sys.exit(1)
    got = admit(five, "bolt", 5)
    if got is not True:
        print(f"NOT OK: the requests of other tenants do not count: bolt has nothing waiting; got {got!r}")
        sys.exit(1)
    got = admit(five[:4], "acme", 5)
    if got is not True:
        print(f"NOT OK: with 4 requests waiting, the fifth is let in; got {got!r}")
        sys.exit(1)

    served_at, refused = serve(REQUESTS, take_turns, CAP)
    print(f"{len(REQUESTS)} requests; one tenant may have {CAP} requests waiting")
    print(f"\n{'request':<9}{'tenant':<8}{'arrives':<9}served in the tick")
    last = 0
    for number, (arrives, tenant) in enumerate(REQUESTS):
        result = "refused"
        if served_at[number] is not None:
            result = str(served_at[number])
            last = max(last, served_at[number])
        print(f"{number + 1:<9}{tenant:<8}{arrives:<9}{result}")
    print(f"\nrefused: {len(refused)} of {len(REQUESTS)}; the last request is served in the tick {last}")
    print("\nOK")
