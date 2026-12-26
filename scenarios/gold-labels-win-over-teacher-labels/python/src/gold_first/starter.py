"""Practice: change one behavior of the worked example.

Some of the tickets with a gold label are kept for evaluation: the model is
scored on them, so it must never train on them. Write training_table: the
merged labels, without the tickets that are held out.

Hint: loop over the items of merged(gold, teacher), and skip a ticket with
continue when it is in held_out. With `in`, a set answers whether a value
is in it.

Expected: with t05 and t07 held out, the table has 9 tickets, and t09 still
has its gold label.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import sys

TEACHER = {
    "t01": "refund", "t02": "login", "t03": "billing", "t04": "refund", "t05": "refund",
    "t06": "login", "t07": "shipping", "t08": "billing", "t09": "billing", "t10": "shipping",
}
GOLD = {"t02": "login", "t05": "chargeback", "t07": "shipping", "t09": "refund", "t11": "chargeback"}


HELD_OUT = {"t05", "t07"}       # a set: the tickets that the model is scored on


def merged(gold, teacher):
    """One label for every ticket, with its source: the gold label where
    there is one, and the teacher's label otherwise."""
    labels = {}
    for ticket, label in teacher.items():
        labels[ticket] = (label, "teacher")
    for ticket, label in gold.items():
        labels[ticket] = (label, "gold")
    return labels


def training_table(gold, teacher, held_out):
    """Your change goes here. As shipped no ticket is left out."""
    return merged(gold, teacher)


def listed(tickets):
    """Tickets in order as text, or the word none."""
    return " ".join(sorted(tickets)) or "none"


if __name__ == "__main__":
    table = training_table(GOLD, TEACHER, HELD_OUT)
    inside = []
    for ticket in HELD_OUT:
        if ticket in table:
            inside.append(ticket)
    if inside:
        print(f"NOT OK: t05 and t07 are held out for evaluation, and must not be in the table; in it: {listed(inside)}")
        sys.exit(1)
    if listed(table) != "t01 t02 t03 t04 t06 t08 t09 t10 t11":
        print(f"NOT OK: the other 9 tickets are all in the table; got: {listed(table)}")
        sys.exit(1)
    if (table["t09"], table["t11"], table["t01"]) != (("refund", "gold"), ("chargeback", "gold"), ("refund", "teacher")):
        print(f"NOT OK: a ticket that is not held out has the label and the source of the merge; got for t09, t11, and t01: {table['t09']}, {table['t11']}, {table['t01']}")
        sys.exit(1)
    if (len(GOLD), len(TEACHER), training_table(GOLD, TEACHER, set())) != (5, 10, merged(GOLD, TEACHER)):
        print(f"NOT OK: the labels that came in are left as they were, and with nothing held out the table is the whole merge; gold has {len(GOLD)} labels, the teacher {len(TEACHER)}")
        sys.exit(1)

    from_gold = 0
    for label, source in table.values():
        if source == "gold":
            from_gold += 1
    print(f"held out for evaluation: {listed(HELD_OUT)}")
    print(f"the training table: {len(table)} tickets, {from_gold} with a gold label and {len(table) - from_gold} with the teacher's")
    print(f"t09 is in it with the label {table['t09'][0]}, from {table['t09'][1]}")
    print("\nOK")
