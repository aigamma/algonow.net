"""Worked example: merge gold labels and teacher labels so that the gold one wins.

Orbit trains a small model to sort support tickets, on labels that a large
teacher model wrote. Support leads had also labeled some tickets by hand,
mostly the ones the teacher gets wrong. The two sets of labels were merged
with {**gold, **teacher}. In a merge like that the later dictionary wins, so
wherever both had a label, the teacher's label replaced the human one, and
the corrections were gone. This file merges with the gold label first in
rank, keeps the source of every label, and lists where the two disagree.

Input: the teacher's labels for ten tickets and gold labels for five, inline.
Output: both merges side by side, and the tickets on which the two disagree.
Run alone: python solution.py
"""

TEACHER = {
    "t01": "refund", "t02": "login", "t03": "billing", "t04": "refund", "t05": "refund",
    "t06": "login", "t07": "shipping", "t08": "billing", "t09": "billing", "t10": "shipping",
}
GOLD = {"t02": "login", "t05": "chargeback", "t07": "shipping", "t09": "refund", "t11": "chargeback"}


def merged_shipped(gold, teacher):
    """What shipped: where both have a label, the later dictionary wins,
    and that is the teacher."""
    return {**gold, **teacher}


def merged(gold, teacher):
    """One label for every ticket, with its source: the gold label where
    there is one, and the teacher's label otherwise."""
    labels = {}
    for ticket, label in teacher.items():
        labels[ticket] = (label, "teacher")
    for ticket, label in gold.items():
        labels[ticket] = (label, "gold")
    return labels


def disagreements(gold, teacher):
    """The tickets that both labeled, and labeled differently, each as
    (ticket, gold label, teacher label)."""
    found = []
    for ticket, label in gold.items():
        if ticket in teacher and teacher[ticket] != label:
            found.append((ticket, label, teacher[ticket]))
    return found


if __name__ == "__main__":
    shipped = merged_shipped(GOLD, TEACHER)
    labels = merged(GOLD, TEACHER)
    print(f"{'ticket':<8}{'teacher':<10}{'gold':<12}{'as shipped':<12}{'with the rule':<14}source")
    kept = 0
    for ticket in sorted(labels):
        label, source = labels[ticket]
        note = ""
        if ticket in GOLD and shipped[ticket] == GOLD[ticket]:
            kept += 1
        if ticket in GOLD and shipped[ticket] != GOLD[ticket]:
            note = "   as shipped, the gold label was replaced"
        print(f"{ticket:<8}{TEACHER.get(ticket, '-'):<10}{GOLD.get(ticket, '-'):<12}{shipped[ticket]:<12}{label:<14}{source}{note}")

    both = 0
    for ticket in GOLD:
        if ticket in TEACHER:
            both += 1
    differ = disagreements(GOLD, TEACHER)
    from_gold = 0
    for label, source in labels.values():
        if source == "gold":
            from_gold += 1
    print(f"\ngold labels in the table: {kept} of {len(GOLD)} as shipped, {from_gold} of {len(GOLD)} with the rule")
    print(f"sources with the rule: {from_gold} gold, {len(labels) - from_gold} teacher")
    print(f"both labeled {both} tickets, and disagree on {len(differ)}:")
    for ticket, ours, theirs in differ:
        print(f"  {ticket}: gold says {ours}, the teacher says {theirs}")

    for ticket, label in GOLD.items():
        assert labels[ticket] == (label, "gold"), "every gold label is in the table"
    assert len(labels) == 11 and len(shipped) == 11, "every ticket of either source is in both tables"
    assert labels["t01"] == ("refund", "teacher")
    assert kept == 3 and len(differ) == 2
    print("\nOK")
