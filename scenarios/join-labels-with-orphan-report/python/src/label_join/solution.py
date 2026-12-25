"""Worked example: join labels to tickets and account for every row.

Orbit builds a fine-tuning set from two files: the tickets it exported, and
the labels a vendor sent back for them. What shipped turned the labels into a
dictionary and kept every ticket whose id was in it. Two tickets without a
label vanished, two label rows that matched no ticket were ignored, and for a
ticket that two annotators had labeled differently the later row won. Nothing
was reported. This file joins the same rows and says what happened to each.

Input: six tickets and eight label rows, inline.
Output: the joined rows, a report of everything that was not joined, and what
shipped beside it.
Run alone: python solution.py
"""

TICKETS = [
    ("t1", "refund not received"),
    ("t2", "cannot log in"),
    ("t3", "site is down"),
    ("t4", "charged twice"),
    ("t5", "reset my password"),
    ("t6", "export my data"),
]
# What the vendor sent back, one row per annotation: (ticket id, label).
LABELS = [
    ("t1", "billing"),
    ("t2", "account"),
    ("t3", "outage"),
    ("t4", "billing"),
    ("t3", "outage"),
    ("T5", "account"),
    ("t7", "security"),
    ("t4", "account"),
]


def join_with_report(tickets, labels):
    """Join labels to tickets by id. Returns the joined rows, and a report
    that accounts for every ticket and every label row that was not joined."""
    texts = {}
    for ticket_id, text in tickets:
        if ticket_id in texts:
            raise ValueError(f"ticket {ticket_id} appears twice")
        texts[ticket_id] = text
    found = {}                                      # ticket id -> every label it was given
    for ticket_id, label in labels:
        found.setdefault(ticket_id, []).append(label)

    rows = []
    report = {"unlabeled": [], "orphans": sorted(found.keys() - texts.keys()), "agreeing": [], "conflicts": {}}
    for ticket_id, text in texts.items():
        given = found.get(ticket_id, [])
        if not given:
            report["unlabeled"].append(ticket_id)
        elif len(set(given)) > 1:                   # more than one different label
            report["conflicts"][ticket_id] = given
        else:
            rows.append((ticket_id, text, given[0]))
            if len(given) > 1:
                report["agreeing"].append(ticket_id)
    return rows, report


def join_silently(tickets, labels):
    """What shipped: a dictionary of labels, and whatever happens to match."""
    label_of = dict(labels)                         # a repeated id keeps only its last label
    rows = []
    for ticket_id, text in tickets:
        if ticket_id in label_of:
            rows.append((ticket_id, text, label_of[ticket_id]))
    return rows


def show(rows):
    for ticket_id, text, label in rows:
        print(f"  {ticket_id:<4}{label:<10}{text}")


if __name__ == "__main__":
    print(f"{len(TICKETS)} tickets and {len(LABELS)} label rows")
    rows, report = join_with_report(TICKETS, LABELS)
    print(f"\njoined: {len(rows)} rows")
    show(rows)
    print("not joined:")
    print(f"  no label for the ticket:   {' '.join(report['unlabeled'])}")
    print(f"  no ticket for the label:   {' '.join(report['orphans'])}")
    for ticket_id, given in report["conflicts"].items():
        print(f"  labels that disagree:      {ticket_id} ({', '.join(given)})")
    print(f"labeled twice with the same label, joined once: {' '.join(report['agreeing'])}")

    used = in_conflict = without_ticket = 0
    for ticket_id, label in LABELS:
        if ticket_id in report["conflicts"]:
            in_conflict += 1
        elif ticket_id in report["orphans"]:
            without_ticket += 1
        else:
            used += 1
    print(f"tickets: {len(rows)} joined + {len(report['unlabeled'])} without a label + {len(report['conflicts'])} in conflict = {len(TICKETS)}")
    print(f"label rows: {used} used + {in_conflict} in conflict + {without_ticket} without a ticket = {len(LABELS)}")

    shipped = join_silently(TICKETS, LABELS)
    print(f"\nwhat shipped: {len(shipped)} rows and no report")
    show(shipped)

    try:
        join_with_report(TICKETS + [("t2", "cannot log in again")], LABELS)
    except ValueError as error:
        print(f"\nrejected: {error}")

    assert len(rows) + len(report["unlabeled"]) + len(report["conflicts"]) == len(TICKETS), "every ticket is accounted for"
    assert used + in_conflict + without_ticket == len(LABELS), "every label row is accounted for"
    assert ("t4", "charged twice", "account") in shipped, "what shipped let the later of two labels win"
    print("\nOK")
