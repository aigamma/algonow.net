"""Worked example: split by time, so that the evaluation set is the future.

Orbit trains a ticket router on the tickets it has, and holds some of them
back to grade it. The split that shipped was random. Tickets about one new
feature or one incident arrive within days of each other and resemble each
other, and a random split puts some of them on each side: the router is
graded on tickets from before the ones it learned from. The grade was high,
and the month after was not. This file splits at a day instead: everything
before it is for training, everything from it on is for evaluation.

Input: twenty tickets with their days and topics, inline.
Output: both splits, and for each what the evaluation set knows of the past.
Run alone: python solution.py
"""
import random
from datetime import date

SHARE = 0.75            # the part of the tickets that goes to training, as shipped
SEED = 4                # the seed of the shuffle that shipped
CUTOFF = "2026-03-23"   # the first day of evaluation, with the rule

TICKETS = [
    {"id": "t01", "day": "2026-03-02", "topic": "refund"},
    {"id": "t02", "day": "2026-03-03", "topic": "login"},
    {"id": "t03", "day": "2026-03-04", "topic": "billing"},
    {"id": "t04", "day": "2026-03-05", "topic": "refund"},
    {"id": "t05", "day": "2026-03-06", "topic": "export"},
    {"id": "t06", "day": "2026-03-09", "topic": "login"},
    {"id": "t07", "day": "2026-03-10", "topic": "refund"},
    {"id": "t08", "day": "2026-03-11", "topic": "billing"},
    {"id": "t09", "day": "2026-03-12", "topic": "login"},
    {"id": "t10", "day": "2026-03-13", "topic": "refund"},
    {"id": "t11", "day": "2026-03-16", "topic": "export"},
    {"id": "t12", "day": "2026-03-17", "topic": "billing"},
    {"id": "t13", "day": "2026-03-18", "topic": "login"},
    {"id": "t14", "day": "2026-03-19", "topic": "refund"},
    {"id": "t15", "day": "2026-03-20", "topic": "login"},
    {"id": "t16", "day": "2026-03-23", "topic": "passkey"},
    {"id": "t17", "day": "2026-03-24", "topic": "passkey"},
    {"id": "t18", "day": "2026-03-25", "topic": "login"},
    {"id": "t19", "day": "2026-03-26", "topic": "passkey"},
    {"id": "t20", "day": "2026-03-27", "topic": "refund"},
]


def day_of(ticket):
    """The day of a ticket as a date, which compares in order of time."""
    return date.fromisoformat(ticket["day"])


def split_shipped(tickets, share, seed):
    """What shipped: shuffle the tickets, and cut. Returns (train, evaluation)."""
    shuffled = list(tickets)
    random.Random(seed).shuffle(shuffled)
    cut = round(len(shuffled) * share)
    return shuffled[:cut], shuffled[cut:]


def split_by_time(tickets, cutoff):
    """Returns (train, evaluation), each in order of time: the tickets from
    before the day `cutoff`, and the tickets of that day and later."""
    first = date.fromisoformat(cutoff)
    train = []
    evaluation = []
    for ticket in sorted(tickets, key=lambda each: (day_of(each), each["id"])):
        if day_of(ticket) < first:
            train.append(ticket)
        else:
            evaluation.append(ticket)
    if not train or not evaluation:
        raise ValueError(f"a cutoff of {cutoff} leaves {len(train)} tickets for training and {len(evaluation)} for evaluation")
    return train, evaluation


def from_the_past(train, evaluation):
    """How many evaluation tickets are older than the newest training ticket."""
    newest = None
    for ticket in train:
        if newest is None or day_of(ticket) > newest:
            newest = day_of(ticket)
    count = 0
    for ticket in evaluation:
        if newest is not None and day_of(ticket) < newest:
            count += 1
    return count


def never_seen(train, evaluation):
    """The topics of the evaluation tickets that no training ticket has."""
    seen = set()
    for ticket in train:
        seen.add(ticket["topic"])
    new = set()
    for ticket in evaluation:
        if ticket["topic"] not in seen:
            new.add(ticket["topic"])
    return sorted(new)


def ids(tickets):
    """The ids of some tickets as text, with spaces between."""
    names = []
    for ticket in tickets:
        names.append(ticket["id"])
    return " ".join(names)


def report(train, evaluation):
    print(f"  train       {ids(train)}")
    print(f"  evaluation  {ids(evaluation)}")
    print(f"  evaluation tickets older than the newest training ticket: {from_the_past(train, evaluation)} of {len(evaluation)}")
    print(f"  topics in evaluation that training has not seen: {' '.join(never_seen(train, evaluation)) or 'none'}")


if __name__ == "__main__":
    old_train, old_evaluation = split_shipped(TICKETS, SHARE, SEED)
    train, evaluation = split_by_time(TICKETS, CUTOFF)
    print(f"{len(TICKETS)} tickets from {TICKETS[0]['day']} to {TICKETS[-1]['day']}")
    print(f"\nas shipped: shuffled with seed {SEED}, then cut")
    report(old_train, old_evaluation)
    print(f"\nby time: evaluation starts on {CUTOFF}")
    report(train, evaluation)

    assert len(train) == len(old_train) and len(evaluation) == len(old_evaluation), "both splits hold back as many tickets"
    assert from_the_past(train, evaluation) == 0, "no evaluation ticket is from before a training ticket"
    assert from_the_past(old_train, old_evaluation) == len(old_evaluation), "as shipped, every one of them is"
    assert never_seen(train, evaluation) == ["passkey"] and never_seen(old_train, old_evaluation) == []
    print("\nOK")
