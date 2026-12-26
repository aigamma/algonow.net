"""Practice: change one behavior of the worked example.

The worked example asks a second replica when the first one has not
answered after a delay, and takes the answer that comes first. As this file
is written, both attempts then run to their end, and the one that lost is
paid for in full. Change work so that both attempts are stopped at the
moment of the reply.

Hint: the reply comes after waited(first, second, delay) seconds. The first
attempt has run that long. The second one was sent `delay` seconds in, so
it has run for the reply minus the delay.

Expected: the twenty calls cost 8.69 replica seconds, not 14.66.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import sys

DELAY = 0.44            # the 90th percentile of the first attempts, from the worked example

CALLS = [               # (seconds the first replica takes, seconds a second one would take)
    (0.31, 0.36), (0.42, 0.29), (0.28, 0.33), (0.35, 0.41), (0.39, 0.30),
    (0.33, 0.38), (2.40, 0.34), (0.30, 0.35), (0.44, 0.31), (0.37, 0.40),
    (0.29, 0.32), (0.36, 0.37), (0.41, 0.28), (5.20, 0.41), (0.32, 0.36),
    (0.38, 0.30), (0.34, 0.43), (0.27, 0.35), (0.40, 0.33), (0.35, 0.31),
]


def waited(first, second, delay):
    """Ask a second replica after `delay` seconds without an answer, and
    take whichever answer comes first."""
    return min(first, delay + second)


def work(first, second, delay):
    """Your change goes here. As shipped both attempts run to their end."""
    if first <= delay:
        return first
    return first + second


def total_work(calls, delay):
    """The replica seconds that all the calls cost together."""
    total = 0.0
    for first, second in calls:
        total += work(first, second, delay)
    return total


if __name__ == "__main__":
    got = work(2.40, 0.34, DELAY)
    if round(got, 2) != 1.12:
        print(f"NOT OK: call 7 is answered after 0.78 seconds by the second attempt, which ran for 0.34; the first one is stopped there, so the call costs 1.12 replica seconds; got {got:.2f}")
        sys.exit(1)
    got = work(0.60, 0.50, DELAY)
    if round(got, 2) != 0.76:
        print(f"NOT OK: a first attempt that answers after 0.60 seconds wins; the second one was sent after 0.44 and is stopped 0.16 later, so the call costs 0.76; got {got:.2f}")
        sys.exit(1)
    got = work(0.31, 0.36, DELAY)
    if round(got, 2) != 0.31:
        print(f"NOT OK: a call that is answered before the delay has one attempt, and costs its 0.31 seconds; got {got:.2f}")
        sys.exit(1)

    print(f"{'call':>4}{'first':>8}{'second':>8}{'reply':>8}   replica seconds")
    full = 0.0
    single = 0.0
    for place in range(len(CALLS)):
        first, second = CALLS[place]
        single += first
        full += first
        if first > DELAY:
            full += second
            print(f"{place + 1:>4}{first:>8.2f}{second:>8.2f}{waited(first, second, DELAY):>8.2f}   {work(first, second, DELAY):.2f}, not {first + second:.2f}")
    print(f"\n{len(CALLS)} calls cost {total_work(CALLS, DELAY):.2f} replica seconds with the losing attempt stopped, and {full:.2f} with both run to their end")
    print(f"one attempt for each call, and no second one, costs {single:.2f}")
    print("\nOK")
