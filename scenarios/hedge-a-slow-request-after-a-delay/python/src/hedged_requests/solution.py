"""Worked example: ask a second replica when the first one is slow.

Orbit's assistant sends every request to one replica of its model. Most
answers come in under half a second, and now and then a replica is slow
and takes seconds. The client that shipped waited for its answer, and asked
again only after a timeout of three seconds, so a slow call was felt almost
in full. This file asks a second replica after a short delay, and takes
whichever answer comes first.

Input: for twenty calls, the seconds the first replica takes and the
seconds a second one would take, inline.
Output: the median, the 95th percentile, and the slowest reply, with the
attempts made, both ways.
Run alone: python solution.py
"""
import math

TIMEOUT = 3.0           # as shipped: give up on the first attempt after this many seconds
SHARE = 90              # with the rule: the delay is this percentile of the first attempts

CALLS = [               # (seconds the first replica takes, seconds a second one would take)
    (0.31, 0.36), (0.42, 0.29), (0.28, 0.33), (0.35, 0.41), (0.39, 0.30),
    (0.33, 0.38), (2.40, 0.34), (0.30, 0.35), (0.44, 0.31), (0.37, 0.40),
    (0.29, 0.32), (0.36, 0.37), (0.41, 0.28), (5.20, 0.41), (0.32, 0.36),
    (0.38, 0.30), (0.34, 0.43), (0.27, 0.35), (0.40, 0.33), (0.35, 0.31),
]


def percentile(values, p):
    """The value that `p` percent of the values are at or below, by the
    nearest rank: the smallest value with that many at or below it."""
    ordered = sorted(values)
    rank = math.ceil(p * len(ordered) / 100)
    return ordered[max(rank, 1) - 1]


def waited_shipped(first, second, timeout):
    """What shipped: wait for the first attempt up to the timeout, then
    drop it and wait for a second one from its start."""
    if first <= timeout:
        return first
    return timeout + second


def waited(first, second, delay):
    """Ask a second replica after `delay` seconds without an answer, and
    take whichever answer comes first."""
    return min(first, delay + second)


def replies(calls, wait, limit):
    """The seconds until the reply of every call under the function `wait`,
    and the attempts made: one for a call, two when its first attempt took
    longer than `limit`."""
    seconds = []
    attempts = 0
    for first, second in calls:
        seconds.append(wait(first, second, limit))
        attempts += 1
        if first > limit:
            attempts += 1
    return seconds, attempts


if __name__ == "__main__":
    firsts = []
    for first, second in CALLS:
        firsts.append(first)
    delay = percentile(firsts, SHARE)
    old, old_attempts = replies(CALLS, waited_shipped, TIMEOUT)
    new, new_attempts = replies(CALLS, waited, delay)

    print(f"{len(CALLS)} calls; {SHARE} in a hundred first attempts answer within {delay:.2f} seconds, and the slowest takes {max(firsts):.2f}")
    print(f"\n{'':<32}{'median':>8}{'p95':>8}{'slowest':>9}{'attempts':>10}")
    rows = ((f"as shipped, a timeout of {TIMEOUT:.2f}", old, old_attempts), (f"with the rule, a delay of {delay:.2f}", new, new_attempts))
    for label, seconds, attempts in rows:
        print(f"{label:<32}{percentile(seconds, 50):>8.2f}{percentile(seconds, 95):>8.2f}{max(seconds):>9.2f}{attempts:>10}")

    print("\nthe calls whose first attempt was slow:")
    for place in range(len(CALLS)):
        first, second = CALLS[place]
        if first > delay:
            print(f"  call {place + 1}: the first attempt takes {first:.2f}; the reply comes after {old[place]:.2f} as shipped, {new[place]:.2f} with the rule")

    assert percentile(new, 50) == percentile(old, 50), "the usual call is not changed"
    assert max(new) < 1.0 < percentile(old, 95), "no reply takes a second with the rule"
    assert new_attempts == old_attempts + 1, "at the price of one more attempt"
    print("\nOK")
