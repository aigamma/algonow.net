"""Scale down only after the load has stayed low.

Orbit's model runs on replicas that each answer 10 requests a minute, and a
new replica loads its model for 2 minutes before it answers anything. The
autoscaler that shipped set the number of replicas each minute to what the
minute before had needed. The load wobbles from minute to minute, so the
scaler stopped a replica in every dip and started one again a minute later.
A replica that is loading answers nothing, and the fourth replica was never
ready when it was needed: 9 starts in 24 minutes, and 49 requests turned
away.

The rule: scale up at once, and scale down only after the load has stayed
low for a whole window. The plan for a minute is the highest number of
replicas wanted in the last 5 minutes.

Run alone: python solution.py
"""
import math

CAPACITY = 10     # requests a minute that one replica answers
WARMUP = 2        # minutes a new replica loads its model before it answers
WINDOW = 5        # minutes the load must stay low before a replica is stopped
START = 3         # replicas that are ready at minute 0

# The requests of each minute, from minute 0.
LOADS = [24, 31, 28, 33, 27, 34, 29, 32, 28, 35, 14, 12,
         33, 30, 13, 31, 12, 11, 13, 12, 11, 12, 13, 11]


def wanted(load, capacity):
    """The replicas that a minute with so many requests needs."""
    return math.ceil(load / capacity)


def as_shipped(loads, start, capacity):
    """What shipped: the plan for a minute is what the minute before
    needed. The first minute has the replicas that were there."""
    plan = [start]
    for load in loads[:-1]:
        plan.append(wanted(load, capacity))
    return plan


def by_the_rule(loads, start, capacity, window):
    """The rule: the plan for a minute is the highest number wanted in the
    `window` minutes before it. So the plan rises at once, and it falls
    only when the load has stayed low for the whole window."""
    wants = []
    for load in loads:
        wants.append(wanted(load, capacity))
    plan = [start]
    for minute in range(1, len(loads)):
        plan.append(max(wants[max(0, minute - window):minute]))
    return plan


def run(plan, loads, capacity, warmup):
    """Play a plan against the load. A replica that is started answers
    from `warmup` minutes later, and the newest replicas are stopped
    first. Returns two lists, the replicas that are ready in each minute
    and the requests turned away in it, and two totals: the starts, and
    the replica minutes that are paid for."""
    ready_at = [0] * plan[0]      # for every replica, the minute from which it answers
    ready, away, starts, paid = [], [], 0, 0
    for minute, load in enumerate(loads):
        missing = plan[minute] - len(ready_at)
        if missing > 0:
            starts += missing
            ready_at = ready_at + [minute + warmup] * missing
        else:
            ready_at = ready_at[:plan[minute]]
        answering = 0
        for at in ready_at:
            if at <= minute:
                answering += 1
        ready.append(answering)
        away.append(max(0, load - answering * capacity))
        paid += len(ready_at)
    return ready, away, starts, paid


def row(label, numbers):
    """One line of the table: a label, and every number in three places."""
    text = f"{label:<10}"
    for number in numbers:
        text += f"{number:>3}"
    return text


if __name__ == "__main__":
    wants = []
    for load in LOADS:
        wants.append(wanted(load, CAPACITY))
    print(row("minute", range(len(LOADS))))
    print(row("requests", LOADS))
    print(row("wanted", wants))

    shipped = as_shipped(LOADS, START, CAPACITY)
    ruled = by_the_rule(LOADS, START, CAPACITY, WINDOW)
    results = []
    for title, plan in (("as shipped: what the minute before needed", shipped),
                        (f"with the rule: the most wanted in the last {WINDOW} minutes", ruled)):
        ready, away, starts, paid = run(plan, LOADS, CAPACITY, WARMUP)
        results.append((starts, sum(away), paid))
        print()
        print(title)
        print(row("  plan", plan))
        print(row("  ready", ready))
        print(row("  away", away))
        print(f"  starts: {starts} | turned away: {sum(away)} of {sum(LOADS)} requests | "
              f"replica minutes: {paid}")

    assert shipped[:4] == [3, 3, 4, 3], "as shipped the plan follows the minute before"
    assert ruled[:4] == [3, 3, 4, 4], "the rule rises at once and holds"
    assert ruled[20:22] == [4, 2], "the rule lets go after five quiet minutes"
    assert max(run(shipped, LOADS, CAPACITY, WARMUP)[0]) == 3, "the fourth replica is never ready"
    assert results[0] == (9, 49, 69), "what shipped: starts, requests turned away, minutes"
    assert results[1] == (1, 4, 88), "the rule: fewer starts and losses, for more minutes"
    assert by_the_rule(LOADS, START, CAPACITY, 1) == shipped, "a window of 1 is what shipped"
    print("OK")
