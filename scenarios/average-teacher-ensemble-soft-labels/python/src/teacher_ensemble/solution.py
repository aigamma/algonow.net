"""Worked example: average several teachers into one soft label per ticket.

Orbit distilled its intent classifier from one teacher run, so the student
learned that run's mistakes along with its answers. Two more teacher runs were
available. Averaging the three probability rows for a ticket gives one soft
label: a mistake that only one teacher makes is outvoted, and a teacher who is
sure counts for more than one who is guessing. This file averages three
teachers on six tickets and compares the result with each teacher alone and
with a plain vote of their top labels.

Input: six tickets inline, each with its gold label and three probability rows.
Output: one line per ticket, then how many answers each method got right.
Run alone: python solution.py
"""

LABELS = ["refund", "cancel", "upgrade"]

# One record per ticket: the gold label, and one row of probabilities from each
# teacher (a, then b, then c), in the order of LABELS.
TICKETS = [
    {"id": "t1", "gold": "refund", "teachers": [[0.80, 0.15, 0.05], [0.70, 0.20, 0.10], [0.90, 0.05, 0.05]]},
    {"id": "t2", "gold": "cancel", "teachers": [[0.55, 0.35, 0.10], [0.20, 0.70, 0.10], [0.15, 0.75, 0.10]]},
    {"id": "t3", "gold": "upgrade", "teachers": [[0.10, 0.20, 0.70], [0.05, 0.15, 0.80], [0.10, 0.50, 0.40]]},
    {"id": "t4", "gold": "cancel", "teachers": [[0.05, 0.90, 0.05], [0.50, 0.40, 0.10], [0.45, 0.40, 0.15]]},
    {"id": "t5", "gold": "refund", "teachers": [[0.75, 0.15, 0.10], [0.60, 0.30, 0.10], [0.85, 0.10, 0.05]]},
    {"id": "t6", "gold": "upgrade", "teachers": [[0.05, 0.80, 0.15], [0.10, 0.75, 0.15], [0.10, 0.30, 0.60]]},
]


def average_rows(rows):
    """One row from several: the mean of each class across the rows."""
    if not rows:
        raise ValueError("no rows to average")
    for row in rows:
        if abs(sum(row) - 1.0) > 1e-6:
            raise ValueError(f"a row must sum to 1, got {sum(row):.2f}")
    averaged = []
    for column in zip(*rows, strict=True):    # one tuple per class: its probability from every teacher
        averaged.append(sum(column) / len(column))
    return averaged


def top_label(row, labels):
    """The label with the highest probability; the earliest label wins a tie."""
    return labels[row.index(max(row))]


def vote(rows, labels):
    """A plain vote: each teacher's top label, and the label named most often
    wins; the earliest label wins a tie."""
    votes = []
    for row in rows:
        votes.append(top_label(row, labels))
    return max(labels, key=votes.count)


def shown(label, gold):
    """The label as printed: a star marks an answer that is not the gold label."""
    if label == gold:
        return label
    return label + "*"


def spaced(row):
    """A row as printed: each probability with two decimals."""
    text = ""
    for probability in row:
        text += f"{probability:.2f} "
    return text.strip()


if __name__ == "__main__":
    names = ["a", "b", "c"]
    right = {"a": 0, "b": 0, "c": 0, "vote": 0, "average": 0}

    print(f"{'ticket':<8}{'gold':<9}{'a':<9}{'b':<9}{'c':<9}{'vote':<9}{'averaged row':<16}top")
    for ticket in TICKETS:
        gold = ticket["gold"]
        rows = ticket["teachers"]
        line = f"{ticket['id']:<8}{gold:<9}"
        for name, row in zip(names, rows):
            label = top_label(row, LABELS)
            if label == gold:
                right[name] += 1
            line += f"{shown(label, gold):<9}"

        voted = vote(rows, LABELS)
        if voted == gold:
            right["vote"] += 1
        averaged = average_rows(rows)
        label = top_label(averaged, LABELS)
        if label == gold:
            right["average"] += 1
        print(f"{line}{shown(voted, gold):<9}{spaced(averaged):<16}{shown(label, gold)}")

    print(f"\nright answers out of {len(TICKETS)}")
    for name in names:
        print(f"  teacher {name} alone      {right[name]}")
    print(f"  vote of top labels   {right['vote']}")
    print(f"  averaged rows        {right['average']}")

    try:
        average_rows([[0.5, 0.5], [0.2, 0.3, 0.5]])
    except ValueError as error:
        print(f"\nrejected: {error}")
    try:
        average_rows([[2.1, 0.9, 0.6], [0.2, 0.3, 0.5]])
    except ValueError as error:
        print(f"rejected: {error}")

    assert right == {"a": 4, "b": 4, "c": 4, "vote": 4, "average": 5}
    assert vote(TICKETS[3]["teachers"], LABELS) == "refund", "two unsure teachers outvote the one who is right"
    assert top_label(average_rows(TICKETS[3]["teachers"]), LABELS) == "cancel", "the average listens to how sure each one is"
    print("\nOK")
