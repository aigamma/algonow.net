"""Practice: change one behavior of the worked example.

A balancer knows one thing that the report does not: what it has sent
itself since the report was written. As the file is written, less_busy
looks at the report alone. Change it so that a replica counts for what
the report says plus what this balancer has sent it since. The first of
the two still wins a tie, and the comparison changes neither the report
nor the count of the sends.

Expected: after the burst: r1 4, r2 4, r3 4, r4 2; the busiest holds 4
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import random
import sys

# the report, written a moment ago: the requests that each replica holds
REPORT = {"r1": 2, "r2": 0, "r3": 3, "r4": 1}
BURST = 8        # the requests that come in before the next report
SEED = 7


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


def less_busy(report, sent, first, second):
    """Your change goes here. As shipped: of two replicas, the one with
    fewer requests in the report, whatever was sent since. The first one
    wins a tie."""
    if report[second] < report[first]:
        return second
    return first


def by_the_rule(report, burst, rng):
    """The two replicas drawn for each request of a burst, and the
    replica that each request is sent to. The balancer counts its sends."""
    names = sorted(report)
    sent = {}
    for name in names:
        sent[name] = 0
    drawn = []
    sends = []
    for count in range(burst):
        first, second = two_at_random(names, rng)
        target = less_busy(report, sent, first, second)
        sent[target] += 1
        drawn.append((first, second))
        sends.append(target)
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
    if less_busy({"r1": 1, "r2": 0}, {"r1": 0, "r2": 2}, "r1", "r2") != "r1":
        print("NOT OK: the report gives r2 no request, and this balancer has sent it 2 since; "
              "with them r2 holds 2, more than the 1 of r1")
        sys.exit(1)
    report = {"r1": 1, "r2": 0}
    sent = {"r1": 0, "r2": 2}
    less_busy(report, sent, "r1", "r2")
    if report != {"r1": 1, "r2": 0} or sent != {"r1": 0, "r2": 2}:
        print("NOT OK: the comparison changed the report or the count of the sends")
        sys.exit(1)
    if less_busy({"r1": 3, "r2": 0}, {"r1": 0, "r2": 1}, "r1", "r2") != "r2":
        print("NOT OK: r1 holds 3 by the report, and r2 holds 1 with what was sent; "
              "the report still counts")
        sys.exit(1)
    if less_busy({"r1": 1, "r2": 0}, {"r1": 0, "r2": 1}, "r2", "r1") != "r2":
        print("NOT OK: with what was sent both hold 1; the first of the two wins a tie")
        sys.exit(1)

    drawn, sends = by_the_rule(REPORT, BURST, random.Random(SEED))
    for place in range(BURST):
        first, second = drawn[place]
        print(f"request {place + 1}: {first} or {second}, to {sends[place]}")
    held = loads(REPORT, sends)
    print(f"after the burst: {told(held)}; the busiest holds {max(held.values())}")
    print("OK")
