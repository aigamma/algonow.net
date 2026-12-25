"""Practice: change one behavior of the worked example.

The three teachers are not equally good. Teacher a is the largest model, and
the team wants its row to count three times as much as the others. Give
average_rows a second parameter, weights, so each teacher's row is multiplied
by that teacher's weight and the sum is divided by the total weight. Without
weights the function must behave exactly as before.

Hint: change the signature to average_rows(rows, weights=None). When weights
is None, make it a list of ones, one per row. Inside the loop over columns,
walk the column and the weights together with zip(column, weights,
strict=True), so a missing weight is an error. Add probability * weight to a
running sum, and divide by sum(weights) where the plain mean divided by the
number of rows.

Expected: for t4 the row becomes 0.22 0.70 0.08 (it was 0.33 0.57 0.10), and
five of the six top labels are right, as before. Run alone: python starter.py
(it prints NOT OK until the change is made)
"""
import sys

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
    """One row from several: the mean of each class across the rows. Your
    change goes here: accept weights, one per row, and return the weighted mean."""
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


WEIGHTS = [3, 1, 1]    # teacher a counts three times


if __name__ == "__main__":
    try:
        weighted = average_rows(TICKETS[3]["teachers"], weights=WEIGHTS)
    except TypeError:
        print("NOT OK: average_rows does not accept weights yet")
        print("Add a second parameter, weights=None, and use it to weight each teacher's row.")
        sys.exit(1)
    for got, want in zip(weighted, [0.22, 0.70, 0.08], strict=True):
        if abs(got - want) > 1e-9:
            print(f"NOT OK: expected t4 with weights 3, 1, 1 to be 0.22 0.70 0.08; got {spaced(weighted)}")
            sys.exit(1)
    plain = average_rows(TICKETS[3]["teachers"])
    if spaced(plain) != "0.33 0.57 0.10":
        print(f"NOT OK: without weights t4 must still be 0.33 0.57 0.10; got {spaced(plain)}")
        sys.exit(1)

    print("weights 3, 1, 1: teacher a counts three times")
    print(f"{'ticket':<8}{'gold':<9}{'plain average':<16}{'weighted':<16}top")
    right = 0
    right_before = 0
    notes = []
    for ticket in TICKETS:
        gold = ticket["gold"]
        plain = average_rows(ticket["teachers"])
        weighted = average_rows(ticket["teachers"], weights=WEIGHTS)
        label = top_label(weighted, LABELS)
        if label == gold:
            right += 1
        if top_label(plain, LABELS) == gold:
            right_before += 1
        print(f"{ticket['id']:<8}{gold:<9}{spaced(plain):<16}{spaced(weighted):<16}{shown(label, gold)}")
        if ticket["id"] in ("t2", "t4"):
            teacher_a = shown(top_label(ticket["teachers"][0], LABELS), gold)
            index = LABELS.index(gold)
            notes.append(f"{ticket['id']}: teacher a says {teacher_a}; {gold} moves from {plain[index]:.2f} to {weighted[index]:.2f}")

    print(f"\nright answers out of {len(TICKETS)}: {right} with weights, {right_before} without")
    for note in notes:
        print(note)

    try:
        average_rows(TICKETS[0]["teachers"], weights=[3, 1])
        print("NOT OK: two weights for three teachers must be rejected; walk them with zip(column, weights, strict=True)")
        sys.exit(1)
    except ValueError as error:
        print(f"\nrejected: {error}")

    assert right == 5
    print("\nOK")
