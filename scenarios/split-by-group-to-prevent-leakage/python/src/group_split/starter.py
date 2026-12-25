"""Practice: change one behavior of the worked example.

Next week new customers arrive, and the split is made again. A seeded shuffle
of the customers then comes out differently, and customers that were in train
land in validation: the leak is back, one retraining later. Write
split_by_hash, which decides each customer alone, from a hash of its name, so
that a customer never changes sides whoever else is in the file.

Hint: hashlib.sha256(name.encode("utf-8")).hexdigest() is a long hexadecimal
string that is always the same for the same name, and int(that, 16) % 100
turns it into a number from 0 to 99. Send a ticket to validation when its
customer's number is under round(share * 100), and to train otherwise. No
shuffle and no grouping are needed.

Expected: validation is dune and fig, 3 of the 16 tickets. When two new
customers arrive, harbor joins validation and nobody changes sides, where the
seeded shuffle of the worked example moves cedar and dune.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import hashlib
import random
import sys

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


# Three tickets that arrive a week later, from two new customers.
ARRIVED = [
    {"id": "t17", "customer": "glade", "label": "bug"},
    {"id": "t18", "customer": "harbor", "label": "billing"},
    {"id": "t19", "customer": "glade", "label": "bug"},
]


def sides(train, valid):
    """Which side each customer is on, as a dictionary from name to side."""
    side = {}
    for ticket in train:
        side[ticket["customer"]] = "train"
    for ticket in valid:
        side[ticket["customer"]] = "validation"
    return side


def moved(before, after):
    """The customers whose side is not the same in two splits."""
    names = []
    for name in sorted(before):
        if after[name] != before[name]:
            names.append(name)
    return names


def split_by_hash(tickets, share):
    """Your change goes here: decide each customer alone, from a hash of its
    name, so that a customer never changes sides."""
    return split_by_customer(tickets, share, SEED)


if __name__ == "__main__":
    train, valid = split_by_hash(TICKETS, SHARE)
    both = sorted(customers_of(train) & customers_of(valid))
    if both:
        print(f"NOT OK: no customer may be on both sides, and these are: {', '.join(both)}")
        sys.exit(1)
    later_train, later_valid = split_by_hash(TICKETS + ARRIVED, SHARE)
    changed = moved(sides(train, valid), sides(later_train, later_valid))
    if changed:
        print(f"NOT OK: {len(changed)} customers changed sides when two new customers arrived: {', '.join(changed)}")
        print("Decide each customer alone, from a hash of its name, so that the others cannot matter.")
        sys.exit(1)
    held = sorted(customers_of(valid))
    if held != ["dune", "fig"]:
        print(f"NOT OK: with sha256 and one hundred buckets, the numbers under 25 belong to dune and fig; validation got {held}")
        sys.exit(1)

    print(f"validation: {len(valid)} of {len(TICKETS)} tickets, from {', '.join(held)}")
    print(f"after {len(ARRIVED)} tickets from 2 new customers, validation is {', '.join(sorted(customers_of(later_valid)))}")
    print("customers that changed sides: none")
    before = split_by_customer(TICKETS, SHARE, SEED)
    after = split_by_customer(TICKETS + ARRIVED, SHARE, SEED)
    seeded = moved(sides(before[0], before[1]), sides(after[0], after[1]))
    print(f"the seeded shuffle of the worked example moved {len(seeded)}: {', '.join(seeded)}")

    assert leaked(train, valid) == [] and leaked(later_train, later_valid) == []
    print("\nOK")
