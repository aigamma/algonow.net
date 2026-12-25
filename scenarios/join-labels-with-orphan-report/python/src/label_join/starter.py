"""Practice: change one behavior of the worked example.

One label row carries the id T5 where the ticket is t5, so the join reports
a ticket without a label and a label without a ticket. They are the same
ticket: the vendor's tool changed the letter case. Write join_with_clean_ids:
it strips spaces from both ends of every id, lowercases it, and then joins.

Hint: build two new lists. For every ticket append (ticket_id.strip().lower(),
text), and do the same for every label row. Then return what
join_with_report gives for the two new lists. The worked function already
refuses two tickets with the same id, and that still has to hold after
cleaning.

Expected: four rows are joined, t1, t2, t3, and t5; only t6 has no label and
only t7 has no ticket. Run alone: python starter.py   (it prints NOT OK until
the change is made)
"""
import sys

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


def show(rows):
    for ticket_id, text, label in rows:
        print(f"  {ticket_id:<4}{label:<10}{text}")


def join_with_clean_ids(tickets, labels):
    """Your change goes here: strip spaces from both ends of every id,
    lowercase it, and then join."""
    return join_with_report(tickets, labels)


if __name__ == "__main__":
    rows, report = join_with_clean_ids(TICKETS, LABELS)
    joined = []
    for ticket_id, text, label in rows:
        joined.append(ticket_id)
    if joined != ["t1", "t2", "t3", "t5"] or report["unlabeled"] != ["t6"] or report["orphans"] != ["t7"]:
        print(f"NOT OK: expected t1 t2 t3 t5 joined, t6 without a label, and t7 without a ticket; got {' '.join(joined)} joined")
        print("Strip and lowercase the id of every ticket and of every label row, then join the two new lists.")
        sys.exit(1)
    spaced, _ = join_with_clean_ids([(" a1", "one")], [("A1 ", "billing")])
    if spaced != [("a1", "one", "billing")]:
        print(f"NOT OK: spaces around an id are stripped on both sides as well; got {spaced}")
        sys.exit(1)
    try:
        join_with_clean_ids([("a1", "one"), ("A1", "two")], [])
    except ValueError as error:
        collision = str(error)
    else:
        print("NOT OK: two tickets whose ids are the same once cleaned have to be rejected, not merged")
        sys.exit(1)

    print("ids stripped of spaces and lowercased before joining")
    print(f"joined: {len(rows)} rows")
    show(rows)
    print("not joined:")
    print(f"  no label for the ticket:   {' '.join(report['unlabeled'])}")
    print(f"  no ticket for the label:   {' '.join(report['orphans'])}")
    for ticket_id, given in report["conflicts"].items():
        print(f"  labels that disagree:      {ticket_id} ({', '.join(given)})")
    print(f"two tickets that become the same id are rejected: {collision}")

    assert len(rows) + len(report["unlabeled"]) + len(report["conflicts"]) == len(TICKETS), "every ticket is still accounted for"
    print("\nOK")
