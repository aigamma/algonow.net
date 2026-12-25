"""Practice: change one behavior of the worked example.

A sample in which every ticket has the same chance still misses a rare label
most of the time: only two of the twenty tickets are outages. Keep a
reservoir for each label instead, filled in the same single pass. Write
reservoir_by_label: a dictionary from each label to a sample of up to k of
its tickets, in which every ticket of that label has the same chance.

Hint: keep two dictionaries, the samples and how many tickets of each label
have been seen. For each ticket, count it: seen[label] = seen.get(label, 0)
+ 1. samples.setdefault(label, []) is the reservoir of its label. Then apply
the rule of the worked example with seen[label] in place of seen.

Expected: with two for each label and seed 3, both access tickets and both
outage tickets are kept, with two of the nine billing tickets and two of the
seven bugs: eight tickets, and every label is there.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import random
import sys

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


def reservoir_by_label(items, k, rng):
    """Your change goes here. As shipped it draws one reservoir from the
    whole stream and sorts it by label afterwards, so a rare label is often
    missing."""
    samples = {}
    for item in reservoir(items, k, rng):
        samples.setdefault(item[2], []).append(item)
    return samples


if __name__ == "__main__":
    per_label = 2
    count = {}
    for name, hour, label in TICKETS:
        count[label] = count.get(label, 0) + 1
    samples = reservoir_by_label(stream(TICKETS), per_label, random.Random(SEED))
    missing = sorted(set(count) - set(samples))
    if missing:
        print(f"NOT OK: every label needs a sample of its own, and these have none: {', '.join(missing)}")
        print("Keep one reservoir for each label, and count the tickets of each label on their own.")
        sys.exit(1)
    for label in sorted(count):
        wanted = min(per_label, count[label])
        if len(samples[label]) != wanted or len(set(samples[label])) != wanted:
            print(f"NOT OK: {label} has {count[label]} tickets, so its sample holds {wanted} different ones; got {samples[label]}")
            sys.exit(1)
        for name, hour, other in samples[label]:
            if other != label:
                print(f"NOT OK: the sample of {label} holds {name}, which is labeled {other}")
                sys.exit(1)
    shown = {}
    for label in sorted(samples):
        names = []
        for name, hour, other in sorted(samples[label]):
            names.append(name)
        shown[label] = " ".join(names)
    if shown != {"access": "t07 t17", "billing": "t06 t16", "bug": "t02 t08", "outage": "t14 t19"}:
        print(f"NOT OK: with seed {SEED} the samples are t06 t16 for billing and t02 t08 for bug; got {shown}")
        sys.exit(1)

    print(f"one reservoir of {per_label} for each label, seed {SEED}:")
    total = 0
    for label in sorted(samples):
        total += len(samples[label])
        print(f"  {label}: {shown[label]} ({len(samples[label])} of {count[label]})")
    print(f"{total} tickets in all, and every label is there")

    runs = 10000
    incomplete = 0
    for seed in range(runs):
        labels = set()
        for name, hour, label in reservoir(stream(TICKETS), total, random.Random(seed)):
            labels.add(label)
        if len(labels) < len(count):
            incomplete += 1
    print(f"one reservoir of {total} for the whole stream misses a label in {incomplete} of {runs} seeds")
    print("\nOK")
