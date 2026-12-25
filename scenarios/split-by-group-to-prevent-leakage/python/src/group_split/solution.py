"""Worked example: split train and validation by customer, so nothing leaks.

Orbit holds out a quarter of its labeled tickets to validate each fine-tune.
The split shuffled the tickets, so tickets from one customer landed on both
sides, and validation rewarded remembering customers: the score looked good,
and the model was no better on a customer it had never seen. This file
shuffles the customers instead and keeps each one whole, and then checks that
no customer is on both sides.

Input: sixteen labeled tickets from six customers, inline.
Output: both splits, with the customers that are on both sides.
Run alone: python solution.py
"""
import random

# Labeled tickets in the order they arrived.
TICKETS = [
    {"id": "t01", "customer": "acme", "label": "billing"},
    {"id": "t02", "customer": "birch", "label": "bug"},
    {"id": "t03", "customer": "acme", "label": "billing"},
    {"id": "t04", "customer": "cedar", "label": "access"},
    {"id": "t05", "customer": "dune", "label": "billing"},
    {"id": "t06", "customer": "birch", "label": "bug"},
    {"id": "t07", "customer": "acme", "label": "billing"},
    {"id": "t08", "customer": "elm", "label": "bug"},
    {"id": "t09", "customer": "cedar", "label": "access"},
    {"id": "t10", "customer": "birch", "label": "bug"},
    {"id": "t11", "customer": "acme", "label": "bug"},
    {"id": "t12", "customer": "fig", "label": "access"},
    {"id": "t13", "customer": "dune", "label": "billing"},
    {"id": "t14", "customer": "cedar", "label": "access"},
    {"id": "t15", "customer": "birch", "label": "bug"},
    {"id": "t16", "customer": "acme", "label": "billing"},
]
SHARE = 0.25            # the part held out for validation
SEED = 9


def split_by_row(tickets, share, seed):
    """What shipped: shuffle the tickets and cut off a share for validation."""
    rows = list(tickets)                            # a copy: the caller's list keeps its order
    random.Random(seed).shuffle(rows)
    target = round(share * len(rows))
    return rows[target:], rows[:target]


def split_by_customer(tickets, share, seed):
    """Shuffle the customers, not the tickets. A customer goes to validation
    whole while it still fits within the target, and to train otherwise."""
    groups = {}
    for ticket in tickets:
        groups.setdefault(ticket["customer"], []).append(ticket)
    customers = sorted(groups)                      # a fixed starting order, whatever the file order
    random.Random(seed).shuffle(customers)
    target = round(share * len(tickets))
    train, valid = [], []
    for customer in customers:
        fits = len(valid) + len(groups[customer]) <= target
        side = valid if fits else train             # a second name for one of the two lists
        side.extend(groups[customer])
    if not train or not valid:
        raise ValueError("one side of the split is empty: too few customers for this share")
    return train, valid


def customers_of(tickets):
    """The set of customers that a list of tickets comes from."""
    names = set()
    for ticket in tickets:
        names.add(ticket["customer"])
    return names


def leaked(train, valid):
    """The validation tickets whose customer is also in train."""
    known = customers_of(train)
    found = []
    for ticket in valid:
        if ticket["customer"] in known:
            found.append(ticket)
    return found


def report(title, train, valid):
    """Print one split: its validation tickets, the customers on both sides,
    and how many validation tickets leak."""
    shown = []
    for ticket in valid:
        shown.append(f"{ticket['id']} {ticket['customer']}")
    both = sorted(customers_of(train) & customers_of(valid))
    print(title)
    print(f"  validation: {', '.join(shown)}")
    print(f"  customers on both sides: {', '.join(both) if both else 'none'}")
    print(f"  {len(leaked(train, valid))} of {len(valid)} validation tickets are from a customer that is also in train")


if __name__ == "__main__":
    target = round(SHARE * len(TICKETS))
    print(f"{len(TICKETS)} tickets from {len(customers_of(TICKETS))} customers, {SHARE:.0%} for validation: {target} tickets\n")
    train, valid = split_by_row(TICKETS, SHARE, SEED)
    report(f"what shipped, a shuffle of the tickets (seed {SEED}):", train, valid)
    shipped_leak = len(leaked(train, valid))
    print()
    train, valid = split_by_customer(TICKETS, SHARE, SEED)
    report(f"split by customer (seed {SEED}):", train, valid)

    assert shipped_leak == 4, "what shipped: every validation ticket is from a customer that is also in train"
    assert leaked(train, valid) == [] and customers_of(train).isdisjoint(customers_of(valid))
    assert len(train) + len(valid) == len(TICKETS) and len(valid) == target
    print("\nOK")
