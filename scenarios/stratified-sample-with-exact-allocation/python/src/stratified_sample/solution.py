"""Worked example: draw a stratified sample whose class counts add up exactly.

Orbit drew six of twenty support tickets at random for a regression set. The
draw held five billing tickets, one account ticket, and no outage ticket at
all, so the evaluation could say nothing about the class that pages people.
A stratified sample fixes the mix first: it decides how many to take from each
class, in proportion to the class sizes, and only then draws at random inside
each class. This file shares the sample across the classes in whole numbers
that add up exactly, and draws with a seed so the sample can be drawn again.

Input: twenty tickets inline, each an id and a label.
Output: the share of each class, the stratified sample, and the plain draw.
Run alone: python solution.py
"""
import math
import random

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


def stratified_sample(tickets, total, seed):
    """Draw `total` ticket ids with the same mix of labels as the whole set.
    Returns the ids and the number drawn from each class."""
    groups = group_by_label(tickets)
    sizes = {}
    for label, ids in groups.items():
        sizes[label] = len(ids)
    counts = allocate(sizes, total)
    rng = random.Random(seed)                   # a generator of its own: the same seed gives the same sample
    sample = []
    for label in sorted(groups):
        sample += rng.sample(groups[label], counts[label])
    return sorted(sample), counts


def plain_sample(tickets, total, seed):
    """What shipped: a random draw from all the tickets, whatever their labels."""
    ids = []
    for ticket_id, label in random.Random(seed).sample(tickets, total):
        ids.append(ticket_id)
    return sorted(ids)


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
    population = len(TICKETS)
    counts = allocate(sizes, SAMPLE_SIZE)
    print(f"{population} tickets, a sample of {SAMPLE_SIZE}")
    print(f"\n{'class':<10}{'size':>5}{'share':>7}{'whole':>7}{'left over':>11}{'drawn':>7}")
    for label, size in sizes.items():
        whole, remainder = divmod(size * SAMPLE_SIZE, population)
        print(f"{label:<10}{size:>5}{size * SAMPLE_SIZE / population:>7.2f}{whole:>7}{remainder:>8}/{population}{counts[label]:>7}")

    sample, counts = stratified_sample(TICKETS, SAMPLE_SIZE, SEED)
    print(f"\nstratified, seed {SEED}: {' '.join(sample)}")
    print(f"  {mix(sample, TICKETS)}")
    plain = plain_sample(TICKETS, SAMPLE_SIZE, SEED)
    print(f"plain draw, seed {SEED}: {' '.join(plain)}")
    print(f"  {mix(plain, TICKETS)}")

    without = population - sizes["outage"]
    chance = math.comb(without, SAMPLE_SIZE) / math.comb(population, SAMPLE_SIZE)
    print(f"\na plain draw of {SAMPLE_SIZE} holds no outage ticket in {chance:.1%} of all possible draws")

    try:
        allocate(sizes, population + 1)
    except ValueError as error:
        print(f"\nrejected: {error}")

    assert sum(counts.values()) == SAMPLE_SIZE and len(sample) == SAMPLE_SIZE, "the shares add up exactly"
    assert counts["outage"] == 1 and "outage 0" in mix(plain, TICKETS), "the stratified sample has what the plain draw missed"
    assert stratified_sample(TICKETS, SAMPLE_SIZE, SEED)[0] == sample, "the same seed draws the same sample"
    print("\nOK")
