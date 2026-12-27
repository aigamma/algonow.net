"""Send a request to the less busy of two replicas.

Orbit runs its model on several replicas, behind balancers that share one
report of the loads: how many requests each replica holds. The report is
written again every few seconds. Every balancer sent every request to the
replica that the report called the least busy. So until the next report
all of them sent everything to the same replica, and it drowned while the
others stood idle.

The rule: for each request pick two replicas at random, and send it to
the one that the report calls the less busy. The report is as old as it
was, but a replica now gets only the requests that drew it.

Run alone: python solution.py
"""
import random

# the report, written a moment ago: the requests that each replica holds
REPORT = {"r1": 2, "r2": 0, "r3": 3, "r4": 1}
BURST = 8        # the requests that come in before the next report
SEED = 7


def least_of_all(report):
    """What shipped: the replica with the fewest requests in the report.
    The first one wins a tie."""
    return min(report, key=report.get)


def two_at_random(names, rng):
    """Two different replicas, picked at random. A replica that is alone
    is picked twice."""
    first = names[int(rng.random() * len(names))]
    others = []
    for name in names:
        if name != first:
            others.append(name)
    if not others:
        return first, first
    second = others[int(rng.random() * len(others))]
    return first, second


def less_busy(report, first, second):
    """The rule: of two replicas, the one with fewer requests in the
    report. The first one wins a tie."""
    if report[second] < report[first]:
        return second
    return first


def as_shipped(report, burst):
    """The replica that each request of a burst is sent to, as shipped."""
    sends = []
    for count in range(burst):
        sends.append(least_of_all(report))
    return sends


def by_the_rule(report, burst, rng):
    """The two replicas drawn for each request of a burst, and the
    replica that each request is sent to."""
    names = sorted(report)
    drawn = []
    sends = []
    for count in range(burst):
        first, second = two_at_random(names, rng)
        drawn.append((first, second))
        sends.append(less_busy(report, first, second))
    return drawn, sends


def loads(report, sends):
    """The requests that each replica holds once the sends are added to
    the report."""
    held = dict(report)
    for name in sends:
        held[name] += 1
    return held


def told(held):
    """A report, or the loads after a burst, as one line of text."""
    parts = []
    for name in sorted(held):
        parts.append(f"{name} {held[name]}")
    return ", ".join(parts)


if __name__ == "__main__":
    print(f"the report, written a moment ago: {told(REPORT)}")
    print(f"then {BURST} requests come in before the next report")
    print()
    shipped = as_shipped(REPORT, BURST)
    print("as shipped, every request goes to the least busy replica of the report")
    print(f"  all {len(shipped)} go to {shipped[0]}")
    held = loads(REPORT, shipped)
    print(f"  after the burst: {told(held)}; the busiest holds {max(held.values())}")
    drawn, sends = by_the_rule(REPORT, BURST, random.Random(SEED))
    print("with the rule, a request goes to the less busy of two replicas picked at random")
    for place in range(BURST):
        first, second = drawn[place]
        print(f"  request {place + 1}: {first} or {second}, to {sends[place]}")
    spread = loads(REPORT, sends)
    print(f"  after the burst: {told(spread)}; the busiest holds {max(spread.values())}")

    assert REPORT == {"r1": 2, "r2": 0, "r3": 3, "r4": 1}, "the report is as it was written"
    assert shipped == ["r2"] * BURST, "as shipped every request goes to one replica"
    assert max(spread.values()) < max(held.values()), "the rule spreads the burst"
    assert sum(spread.values()) == sum(REPORT.values()) + BURST, "no request is lost"
    assert by_the_rule(REPORT, BURST, random.Random(SEED)) == (drawn, sends), "the same seed again"
    assert less_busy({"a": 1, "b": 1}, "b", "a") == "b", "the first of the two wins a tie"
    assert least_of_all({"a": 1, "b": 0, "c": 0}) == "b", "the first one wins a tie"
    rng = random.Random(SEED)
    for count in range(200):
        first, second = two_at_random(["a", "b", "c"], rng)
        assert first != second, "the two replicas are different ones"
    assert two_at_random(["a"], rng) == ("a", "a"), "a replica that is alone is picked twice"
    print("OK")
