"""Join each example with the value it had then.

Orbit trains a model that says how likely a ticket is to be escalated.
One of its inputs is the support tier of the customer, and the training
set was built by joining every ticket with the customer table as it is
today. But support moves a customer to the priority tier after an
escalation, so the tier of today is partly a result of what the model is
asked to predict. In that training set a standard customer hardly ever
escalates, and on the day of the ticket it was the other way round.

The rule: keep the history of a value, and not only its latest state. For
each example, take the last change from before the day of the example: a
change on the day itself may have come after the ticket, so it does not
count. When there is no earlier change, the value is not known: say so,
and never take a later one.

Run alone: python solution.py
"""

# the tier of each customer: (the day of a change, the tier from then on),
# in the order of the days. A day written as year-month-day, with two
# digits for the month and the day, compares as text in the order of time.
HISTORY = {
    "acme": [("2026-01-05", "standard"), ("2026-03-12", "priority")],
    "birch": [("2026-01-09", "standard")],
    "cedar": [("2026-01-20", "standard"), ("2026-02-18", "priority")],
    "delta": [("2026-02-02", "standard")],
    "elm": [("2026-02-10", "standard"), ("2026-03-30", "priority")],
}

# ticket, customer, the day it was opened, and whether it was escalated
TICKETS = [
    ("t01", "delta", "2026-01-28", False),
    ("t02", "acme", "2026-02-03", False),
    ("t03", "cedar", "2026-02-14", True),
    ("t04", "birch", "2026-02-20", False),
    ("t05", "acme", "2026-03-09", True),
    ("t06", "cedar", "2026-03-15", False),
    ("t07", "delta", "2026-03-20", False),
    ("t08", "elm", "2026-03-30", True),
    ("t09", "acme", "2026-04-08", True),
    ("t10", "birch", "2026-04-11", True),
    ("t11", "elm", "2026-04-15", False),
]


def latest(history):
    """What shipped: the tier of today, which is the last change."""
    return history[-1][1]


def as_of(history, day):
    """The tier that a customer had when a day began: that of the last
    change before the day, and None when there is no earlier change."""
    tier = None
    for changed, value in history:
        if changed >= day:
            break
        tier = value
    return tier


def as_shipped(tickets):
    """Every ticket with the tier that its customer has today."""
    rows = []
    for ticket, customer, day, escalated in tickets:
        rows.append((ticket, latest(HISTORY[customer]), escalated))
    return rows


def by_the_rule(tickets):
    """Every ticket with the tier that its customer had when its day
    began."""
    rows = []
    for ticket, customer, day, escalated in tickets:
        rows.append((ticket, as_of(HISTORY[customer], day), escalated))
    return rows


def counted(rows):
    """For each tier, the tickets that escalated and all tickets:
    {tier: [escalated, all]}."""
    counts = {}
    for ticket, tier, escalated in rows:
        if tier not in counts:
            counts[tier] = [0, 0]
        if escalated:
            counts[tier][0] += 1
        counts[tier][1] += 1
    return counts


def report(rows):
    """Print, for both tiers, how many of their tickets escalated."""
    counts = counted(rows)
    for tier in ["standard", "priority"]:
        escalated, total = counts.get(tier, [0, 0])
        print(f"  {tier}: {escalated} of {total} tickets escalated")


if __name__ == "__main__":
    print(f"{len(TICKETS)} tickets, and the tier of {len(HISTORY)} customers over time")
    print()
    shipped = as_shipped(TICKETS)
    print("as shipped, every ticket gets the tier that its customer has today")
    report(shipped)
    ruled = by_the_rule(TICKETS)
    print("with the rule, every ticket gets the tier from the last change before its day")
    report(ruled)
    unknown = []
    other = []
    for one, two in zip(shipped, ruled):
        if two[1] is None:
            unknown.append(two[0])
        if one[1] != two[1]:
            other.append(one[0])
    print(f"  not known yet: {', '.join(unknown)}, opened before the first record of its customer")
    print(f"  {len(other)} of {len(TICKETS)} tickets had another tier then: {', '.join(other)}")

    assert as_of(HISTORY["acme"], "2026-03-12") == "standard", "a change does not count on its day"
    assert as_of(HISTORY["acme"], "2026-03-13") == "priority", "it counts from the day after"
    assert as_of(HISTORY["elm"], "2026-03-30") == "standard", "t08 came before that raise"
    assert as_of(HISTORY["delta"], "2026-01-28") is None, "before the first record, not known"
    assert as_of(HISTORY["elm"], "2026-12-31") == latest(HISTORY["elm"]), "after the last change"
    assert counted(shipped)["standard"] == [1, 4], "as shipped a standard customer looks safe"
    assert counted(ruled)["standard"] == [4, 7], "most escalations came from standard customers"
    print("OK")
