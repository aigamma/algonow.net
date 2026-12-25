"""Worked example: sample a stream so that every record has the same chance.

Orbit spot-checks the labels of each day's ticket export by reading five
tickets. The export arrives as a stream, in the order the tickets came in,
and the check took its first five lines: every sample was from the small
hours, and the afternoon was never looked at. This file draws five tickets in
one pass, without knowing how long the stream is, so that every ticket has
the same chance of being among them.

Input: twenty tickets in the order they arrived, inline, each with the hour
it came in and its label.
Output: what shipped took, what a reservoir takes, and how often each ticket
is chosen over ten thousand seeds.
Run alone: python solution.py
"""
import random
from itertools import islice

# One day's export: ticket, the hour it arrived, its label.
TICKETS = [
    ("t01", 0, "billing"), ("t02", 0, "bug"), ("t03", 1, "billing"), ("t04", 2, "billing"),
    ("t05", 3, "bug"), ("t06", 5, "billing"), ("t07", 7, "access"), ("t08", 8, "bug"),
    ("t09", 9, "billing"), ("t10", 10, "bug"), ("t11", 11, "billing"), ("t12", 12, "bug"),
    ("t13", 13, "billing"), ("t14", 14, "outage"), ("t15", 15, "bug"), ("t16", 16, "billing"),
    ("t17", 18, "access"), ("t18", 20, "billing"), ("t19", 21, "outage"), ("t20", 23, "bug"),
]
WANTED = 5
SEED = 3


def stream(tickets):
    """Hand the tickets out one at a time, the way a file or a queue does:
    there is no length to ask for, and no going back."""
    for ticket in tickets:
        yield ticket


def first_lines(items, k):
    """What shipped: the first k items of the stream."""
    return list(islice(items, k))


def reservoir(items, k, rng):
    """A sample of k items in which every item of the stream has the same
    chance, in one pass, without knowing how long the stream is."""
    if k < 1:
        raise ValueError(f"the sample needs at least 1 item, got {k}")
    sample = []
    for seen, item in enumerate(items, start=1):
        if seen <= k:
            sample.append(item)                 # the first k fill the reservoir
        else:
            slot = rng.randrange(seen)          # a whole number from 0 to seen - 1
            if slot < k:
                sample[slot] = item             # true k times in seen
    return sample


def describe(sample):
    """The tickets of a sample in the order they arrived, and their hours."""
    names = []
    hours = []
    for name, hour, label in sorted(sample):
        names.append(name)
        hours.append(hour)
    return f"{' '.join(names)}, from hours {min(hours)} to {max(hours)}"


if __name__ == "__main__":
    print(f"a stream of {len(TICKETS)} tickets, in the order they arrived; {WANTED} are wanted for a spot check\n")
    shipped = first_lines(stream(TICKETS), WANTED)
    print(f"what shipped, the first {WANTED} lines:")
    print(f"  {describe(shipped)}")
    sample = reservoir(stream(TICKETS), WANTED, random.Random(SEED))
    print(f"a reservoir of {WANTED}, seed {SEED}:")
    print(f"  {describe(sample)}")

    runs = 10000
    chosen = {}
    for name, hour, label in TICKETS:
        chosen[name] = 0
    for seed in range(runs):
        for name, hour, label in reservoir(stream(TICKETS), WANTED, random.Random(seed)):
            chosen[name] += 1
    print(f"\nover {runs} seeds, how often is each ticket in the sample?")
    print(f"  what shipped: {shipped[0][0]} to {shipped[-1][0]} every time, the other {len(TICKETS) - WANTED} never")
    print(f"  the reservoir: every ticket between {min(chosen.values())} and {max(chosen.values())} times; one time in four is {runs * WANTED // len(TICKETS)}")

    assert len(sample) == WANTED and len(set(sample)) == WANTED, "five different tickets"
    assert shipped[-1][1] == 3, "what shipped saw nothing after 3 in the morning"
    assert min(chosen.values()) > 2300 and max(chosen.values()) < 2700, "no ticket is favored"
    print("\nOK")
