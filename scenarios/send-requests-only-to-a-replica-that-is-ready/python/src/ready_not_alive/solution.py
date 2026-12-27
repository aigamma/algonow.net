"""Worked example: send requests only to a replica that is ready.

Orbit serves its model from three replicas behind a balancer. A replica
needs time to start: its process is up after a few seconds, and then it
loads the model for most of a minute. The balancer that shipped asked
one question, whether the process is up, and sent requests as soon as
the answer was yes. Every restart of a replica cost a burst of failed
requests.

The rule: a replica answers two questions, and they are not the same.
Is it alive: does its process run? Is it ready: is the model loaded, so
that it can answer a request? Requests go only to replicas that are
ready. A replica that is alive and not ready is left alone to finish.

Input: a rolling restart of three replicas, with three seconds for each:
the restart begins, the process is up, the model is loaded. One request
arrives in every second. All inline.
Output: for each stretch of time, the replicas that are alive and that
are ready, and the requests that fail as shipped and by the rule.
Run alone: python solution.py
"""

# for each replica: the second its restart begins, the second its new
# process is up, and the second its model is loaded
ROLLOUT = {
    "a": (0, 5, 50),
    "b": (60, 65, 110),
    "c": (120, 125, 170),
}
SECONDS = 180       # one request arrives in every second, numbered from 0


def alive(times, second):
    """Does the process of a replica run in this second?"""
    begins, up, loaded = times
    return second < begins or second >= up


def ready(times, second):
    """Can a replica answer a request in this second?"""
    begins, up, loaded = times
    return second < begins or second >= loaded


def serving(rollout, second, check):
    """The replicas that pass `check` in this second, in their order."""
    names = []
    for name, times in rollout.items():
        if check(times, second):
            names.append(name)
    return names


def route(turn, names):
    """The replica that takes request number `turn`: each one in turn.
    None when there is no replica to take it."""
    if not names:
        return None
    return names[turn % len(names)]


def failed(rollout, first, last, check):
    """How many of the requests of the seconds `first` to `last` fail,
    when requests go to the replicas that pass `check`. A request fails
    when no replica takes it, or when the one that takes it is not ready."""
    count = 0
    for second in range(first, last + 1):
        name = route(second, serving(rollout, second, check))
        if name is None or not ready(rollout[name], second):
            count += 1
    return count


if __name__ == "__main__":
    print(f"a rolling restart of {len(ROLLOUT)} replicas, and one request in every second",
          f"for {SECONDS} seconds\n")
    print(f"{'replica':<9}{'restart begins':<16}{'process is up':<15}model is loaded")
    for name, (begins, up, loaded) in ROLLOUT.items():
        print(f"{name:<9}{begins:<16}{up:<15}{loaded}")

    # the seconds at which something changes cut the time into stretches
    cuts = {0, SECONDS}
    for times in ROLLOUT.values():
        cuts.update(times)
    cuts = sorted(cuts)

    print(f"\n{'seconds':<12}{'alive':<8}{'ready':<8}{'failed as shipped':<19}failed by the rule")
    for first, after in zip(cuts, cuts[1:]):
        last = after - 1
        stretch = f"{first} to {last}"
        are_alive = " ".join(serving(ROLLOUT, first, alive))
        are_ready = " ".join(serving(ROLLOUT, first, ready))
        shipped = failed(ROLLOUT, first, last, alive)
        ruled = failed(ROLLOUT, first, last, ready)
        print(f"{stretch:<12}{are_alive:<8}{are_ready:<8}{shipped:<19}{ruled}")

    shipped = failed(ROLLOUT, 0, SECONDS - 1, alive)
    ruled = failed(ROLLOUT, 0, SECONDS - 1, ready)
    print(f"\nas shipped: {shipped} of {SECONDS} requests failed:",
          "each went to a replica that was alive and not ready")
    print(f"by the rule: {ruled} of {SECONDS} requests failed")

    assert alive(ROLLOUT["a"], 5) and not ready(ROLLOUT["a"], 5), "up, and still loading"
    assert not alive(ROLLOUT["a"], 3) and not ready(ROLLOUT["a"], 3), "between two processes"
    assert alive(ROLLOUT["b"], 30) and ready(ROLLOUT["b"], 30), "before its restart"
    assert serving(ROLLOUT, 20, alive) == ["a", "b", "c"]
    assert serving(ROLLOUT, 20, ready) == ["b", "c"]
    assert route(21, ["b", "c"]) == "c" and route(21, []) is None
    assert (shipped, ruled) == (45, 0)
    print("\nOK")
