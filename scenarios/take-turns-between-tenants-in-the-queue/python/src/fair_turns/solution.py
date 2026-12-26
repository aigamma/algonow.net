"""Worked example: take turns between tenants in the queue.

Orbit serves the model of several customers from one queue, in the order
of arrival. One tenant started a batch job and put eight requests into
the queue at once. Two other tenants, each with a person waiting at a
screen, came a moment later and stood behind all eight. This file lets
the tenants take turns: the next request is the first one of the tenant
that was served longest ago.

Input: eleven requests, each with the tick it arrives and the tenant
that sent it, inline. One request is served in each tick.
Output: for each tick the tenant that is served, first come first
served and by turns; then the mean and the longest wait of each tenant
each way.
Run alone: python solution.py
"""

# (the tick a request arrives, the tenant that sent it), in the order of arrival
REQUESTS = [
    (0, "acme"), (0, "acme"), (0, "acme"), (0, "acme"), (0, "acme"), (0, "acme"), (0, "acme"), (0, "acme"),
    (1, "bolt"), (2, "core"), (4, "bolt"),
]


def first_come(waiting, last_served):
    """What shipped: the request that has waited longest, whoever sent it.
    The waiting requests are in the order of arrival, so it is the first."""
    return 0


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


def serve(requests, choose):
    """Serve one request in each tick. `choose` names the place of the
    waiting request that is served next. Returns for each request the
    tick in which it is served."""
    waiting = []            # (the tick it arrived, its tenant, its number), in the order of arrival
    last_served = {}        # for each tenant, the tick in which it was last served
    served_at = [None] * len(requests)
    arrived = 0
    tick = 0
    while arrived < len(requests) or waiting:
        while arrived < len(requests) and requests[arrived][0] <= tick:
            waiting.append((requests[arrived][0], requests[arrived][1], arrived))
            arrived += 1
        if waiting:
            arrives, tenant, number = waiting.pop(choose(waiting, last_served))
            served_at[number] = tick
            last_served[tenant] = tick
        tick += 1
    return served_at


def waits_of(requests, served_at):
    """The waits of each tenant, in ticks: a dictionary from a tenant to
    the list of the waits of its requests."""
    waits = {}
    for (arrives, tenant), tick in zip(requests, served_at):
        waits.setdefault(tenant, []).append(tick - arrives)
    return waits


def told(waits):
    """Some waits in words, for the table: their mean and the longest."""
    return f"{sum(waits) / len(waits):.1f}, {max(waits)}"


if __name__ == "__main__":
    shipped = serve(REQUESTS, first_come)
    fair = serve(REQUESTS, take_turns)
    print(f"{len(REQUESTS)} requests of {len(waits_of(REQUESTS, shipped))} tenants; one request is served in each tick")

    print(f"\n{'tick':<6}{'first come':<12}take turns")
    for tick in range(len(REQUESTS)):
        print(f"{tick:<6}{REQUESTS[shipped.index(tick)][1]:<12}{REQUESTS[fair.index(tick)][1]}")

    before = waits_of(REQUESTS, shipped)
    after = waits_of(REQUESTS, fair)
    print(f"\n{'':<8}{'':<10}mean wait, and the longest")
    print(f"{'tenant':<8}{'requests':<10}{'first come':<12}take turns")
    every_before = []
    every_after = []
    for tenant in before:
        every_before += before[tenant]
        every_after += after[tenant]
        print(f"{tenant:<8}{len(before[tenant]):<10}{told(before[tenant]):<12}{told(after[tenant])}")
    print(f"{'all':<8}{len(REQUESTS):<10}{told(every_before):<12}{told(every_after)}")

    assert before["bolt"] == [7, 6] and after["bolt"] == [0, 0], "by turns the two requests of bolt do not wait at all"
    assert after["acme"][-1] == 10 and before["acme"][-1] == 7, "the batch job is done three ticks later"
    assert sum(every_before) == sum(every_after), "the same waiting in all: it is moved, and not made"
    assert sorted(fair) == list(range(len(REQUESTS))), "one request in every tick, and no tick is idle"
    print("\nOK")
