"""Practice: change one behavior of the worked example.

The proportional shares give the security class nothing: one ticket in twenty
is a share of 0.30, and its remainder loses. A regression set with no example
of a class cannot catch a regression in that class. Write allocate_at_least_one:
every class gets one first, and the rest of the sample is shared by the same
rule among what each class has left.

Hint: take one from every class, so each class has size - 1 left and the
sample has total - len(sizes) left to share. Build a dictionary of what is
left, call allocate on it, and add one to each count. When nothing is left to
share, every class simply gets one.

Expected: for a sample of 6 the counts are account 2, billing 2, outage 1,
security 1. Run alone: python starter.py   (it prints NOT OK until the change
is made)
"""
import random
import sys


TICKETS = [
    ("t01", "billing"), ("t02", "account"), ("t03", "billing"), ("t04", "billing"), ("t05", "outage"),
    ("t06", "billing"), ("t07", "account"), ("t08", "billing"), ("t09", "billing"), ("t10", "security"),
    ("t11", "billing"), ("t12", "account"), ("t13", "outage"), ("t14", "billing"), ("t15", "account"),
    ("t16", "billing"), ("t17", "billing"), ("t18", "outage"), ("t19", "account"), ("t20", "billing"),
]
SAMPLE_SIZE = 6
SEED = 5


def group_by_label(tickets):
    """The ticket ids of each label, in the order they appear."""
    groups = {}
    for ticket_id, label in tickets:
        groups.setdefault(label, []).append(ticket_id)
    return groups


def allocate(sizes, total):
    """How many to draw from each class: its proportional share in whole
    numbers, with the units left over going to the largest remainders."""
    population = sum(sizes.values())
    if population == 0 or total < 0 or total > population:
        raise ValueError(f"cannot draw {total} from {population}")
    counts = {}
    remainders = {}
    for label, size in sizes.items():
        counts[label], remainders[label] = divmod(size * total, population)
    left = total - sum(counts.values())
    by_remainder = sorted(sizes, key=lambda label: (-remainders[label], label))    # largest remainder first, then by name
    for label in by_remainder[:left]:
        counts[label] += 1
    return counts


def allocate_at_least_one(sizes, total):
    """Your change goes here: one from every class first, then the rest
    shared in proportion to what each class has left."""
    return allocate(sizes, total)


def mix(ids, tickets):
    """How many of the given ids carry each label, as printed."""
    label_of = dict(tickets)
    counts = {}
    for label in sorted(set(label_of.values())):
        counts[label] = 0
    for ticket_id in ids:
        counts[label_of[ticket_id]] += 1
    parts = []
    for label, count in counts.items():
        parts.append(f"{label} {count}")
    return ", ".join(parts)


if __name__ == "__main__":
    groups = group_by_label(TICKETS)
    sizes = {}
    for label in sorted(groups):
        sizes[label] = len(groups[label])
    before = allocate(sizes, SAMPLE_SIZE)
    counts = allocate_at_least_one(sizes, SAMPLE_SIZE)
    if counts != {"account": 2, "billing": 2, "outage": 1, "security": 1}:
        print(f"NOT OK: expected account 2, billing 2, outage 1, security 1; got {counts}")
        print("Give every class one first, then share the rest among what each class has left.")
        sys.exit(1)
    tight = allocate_at_least_one({"a": 1, "b": 3}, 4)
    if tight != {"a": 1, "b": 3}:
        print(f"NOT OK: a class of one ticket cannot give two; for sizes 1 and 3 and a sample of 4 expected 1 and 3, got {tight}")
        sys.exit(1)

    print("one from every class first, then the rest by size")
    print(f"{'class':<10}{'size':>5}{'before':>8}{'now':>5}")
    for label, size in sizes.items():
        print(f"{label:<10}{size:>5}{before[label]:>8}{counts[label]:>5}")

    rng = random.Random(SEED)
    sample = []
    for label in sorted(groups):
        sample += rng.sample(groups[label], counts[label])
    sample = sorted(sample)
    print(f"\nstratified, seed {SEED}: {' '.join(sample)}")
    print(f"  {mix(sample, TICKETS)}")

    assert sum(counts.values()) == SAMPLE_SIZE
    print("\nOK")
