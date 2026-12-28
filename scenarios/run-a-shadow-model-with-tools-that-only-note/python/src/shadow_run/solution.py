"""Run a shadow model with tools that only note.

Orbit wants to replace the model that answers its support tickets. Before
the switch, a candidate answers the same live tickets in the shadow of the
model in use: its answers are compared and thrown away. But the handler
that ran the candidate was the handler that ran the live model, with the
same tools. So the refunds of the candidate were paid as well: some orders
twice, and some that the live model had refused.

The rule: a shadow run is told that it is one. It may read, and a call to
a tool that is not on the list of reads is written down and not run.
Nothing a shadow does can reach a customer, and the notes are the
evidence: what the candidate would have done, beside what was done.

Run alone: python solution.py
"""

# days since each order was delivered
ORDERS = {"A1": 12, "A2": 40, "A3": 8, "A4": 52, "A5": 61, "A6": 25, "A7": 44, "A8": 5}
# eight tickets that ask for money back: the order, and the sum in cents
TICKETS = [
    ("A1", 1500), ("A2", 4200), ("A3", 900), ("A4", 2400),
    ("A5", 3900), ("A6", 12900), ("A7", 5200), ("A8", 1500),
]
LEDGER = []  # every refund that was paid: the order and the cents


def look_up(order):
    """A tool that reads: the days since an order was delivered."""
    return ORDERS[order]


def refund(order, cents):
    """A tool that acts: money leaves the account."""
    LEDGER.append((order, cents))
    return "paid"


TOOLS = {"look_up": look_up, "refund": refund}
READS = {"look_up"}  # the tools that change nothing; every other tool acts


def live(order, cents, days):
    """The model in use, as a stand-in: money back within 30 days."""
    if days <= 30:
        return [("refund", {"order": order, "cents": cents})]
    return []


def candidate(order, cents, days):
    """The candidate, as a stand-in: money back within 45 days, and a
    sum over 100.00 is left to a person."""
    if cents > 10000:
        return []
    if days <= 45:
        return [("refund", {"order": order, "cents": cents})]
    return []


def run(name, arguments, notes=None):
    """Run one tool call. A shadow run comes with a list for notes: in
    it, a call to a tool that is not a read is written down and not run."""
    if notes is not None and name not in READS:
        notes.append((name, arguments))
        return "noted"
    return TOOLS[name](**arguments)


def answer(order, cents, model, notes=None):
    """One ticket, answered by one model: look the order up, ask the
    model, and run the calls that it makes."""
    days = run("look_up", {"order": order}, notes)
    calls = model(order, cents, days)
    for name, arguments in calls:
        run(name, arguments, notes)
    return calls


def serve(tickets, notes):
    """Every ticket, answered by the live model and, in its shadow, by
    the candidate. The orders that the live model refunded."""
    refunded = set()
    for order, cents in tickets:
        if answer(order, cents, live):
            refunded.add(order)
        answer(order, cents, candidate, notes)
    return refunded


def total(payments):
    """The cents of a list of payments."""
    cents = 0
    for order, paid in payments:
        cents += paid
    return cents


def wrongly(payments, refunded):
    """The orders that were paid twice, and the orders that were paid
    although the live model did not refund them."""
    times = {}
    for order, cents in payments:
        times[order] = times.get(order, 0) + 1
    twice = []
    unasked = []
    for order in sorted(times):
        if order not in refunded:
            unasked.append(order)
        elif times[order] > 1:
            twice.append(order)
    return twice, unasked


def money(cents):
    """Cents as a sum with two decimals."""
    return f"{cents / 100:.2f}"


if __name__ == "__main__":
    print(f"{len(TICKETS)} tickets, each answered by the live model "
          "and, in its shadow, by a candidate")
    print()
    print("as shipped, the shadow runs the same tools")
    by_live = serve(TICKETS, None)
    shipped = list(LEDGER)
    twice, unasked = wrongly(shipped, by_live)
    print(f"  {len(shipped)} refunds were paid, {money(total(shipped))}: {len(twice)} orders "
          f"twice, and {len(unasked)} that the live model refused")

    print("with the rule, a shadow run may read, and what it would do is written down")
    LEDGER.clear()
    notes = []
    by_live = serve(TICKETS, notes)
    print(f"  {len(LEDGER)} refunds were paid, {money(total(LEDGER))}, "
          "all by the live model")
    print(f"  {money(total(shipped) - total(LEDGER))} less than as shipped: what a model "
          "paid that answers no customer")
    would = {}
    for name, arguments in notes:
        would[arguments["order"]] = arguments["cents"]
    more = sorted(would.keys() - by_live)
    fewer = sorted(by_live - would.keys())
    extra = 0
    for order in more:
        extra += would[order]
    print(f"  noted: the candidate would also refund {', '.join(more)}, {money(extra)} more, "
          f"and would not refund {', '.join(fewer)}")

    assert len(shipped) == 9 and total(shipped) == 30100, "as shipped nine refunds were paid"
    assert twice == ["A1", "A3", "A8"] and unasked == ["A2", "A7"], "twice, and unasked"
    assert LEDGER == [("A1", 1500), ("A3", 900), ("A6", 12900), ("A8", 1500)], "the live model"
    assert len(notes) == 5 and notes[0] == ("refund", {"order": "A1", "cents": 1500}), "notes"
    assert more == ["A2", "A7"] and fewer == ["A6"] and extra == 9400, "the evidence"
    empty = []
    assert run("refund", {"order": "A9", "cents": 1}, empty) == "noted", "an empty list too"
    assert empty == [("refund", {"order": "A9", "cents": 1})] and len(LEDGER) == 4, "and no pay"
    print("OK")
