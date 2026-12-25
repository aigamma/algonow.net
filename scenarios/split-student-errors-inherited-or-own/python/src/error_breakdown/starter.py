"""Practice: change one behavior of the worked example.

Three inherited errors in twenty tickets say that the teacher has a weak
spot. They do not say where. Make the same breakdown for each label. Write
breakdown_by_label: a dictionary from each label to a Counter of the outcomes
of its tickets.

Hint: by_label.setdefault(label, Counter()) returns the Counter of a label,
and makes a new one the first time that label is seen. Add 1 to its entry for
outcome(label, teacher, student), as the worked breakdown does for all the
tickets together.

Expected: all three inherited errors are access tickets. The teacher gets one
of the five access tickets right, and the student copies it.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
from collections import Counter
import sys

# One row for each test ticket: the label, the teacher's answer, the student's.
ROWS = [
    ("billing", "billing", "billing"), ("bug", "bug", "bug"), ("access", "bug", "bug"), ("billing", "billing", "billing"),
    ("bug", "bug", "bug"), ("billing", "bug", "billing"), ("access", "access", "access"), ("bug", "bug", "billing"),
    ("billing", "billing", "billing"), ("access", "bug", "bug"), ("bug", "bug", "bug"), ("billing", "billing", "access"),
    ("bug", "bug", "bug"), ("access", "bug", "billing"), ("billing", "billing", "billing"), ("bug", "bug", "bug"),
    ("access", "bug", "bug"), ("billing", "billing", "billing"), ("bug", "bug", "bug"), ("billing", "billing", "billing"),
]
TEACHER, STUDENT = 1, 2     # where each answer sits in a row
# The five things that can happen on a ticket, and what each one means.
NOTES = {
    "right": "both are right",
    "inherited": "the student gives the teacher's wrong answer",
    "own": "the teacher is right, and the student is not",
    "both wrong": "both are wrong, with different answers",
    "fixed": "the student is right where the teacher is wrong",
}


def outcome(label, teacher, student):
    """One word for what happened on a ticket."""
    if student == label:
        if teacher == label:
            return "right"
        return "fixed"
    if teacher == label:
        return "own"
    if student == teacher:
        return "inherited"
    return "both wrong"


def breakdown(rows):
    """How many tickets had each outcome."""
    counts = Counter()
    for label, teacher, student in rows:
        counts[outcome(label, teacher, student)] += 1
    return counts


def breakdown_by_label(rows):
    """Your change goes here. As shipped it has one entry for all the
    tickets; it should have one for each label."""
    return {"all": breakdown(rows)}


if __name__ == "__main__":
    by_label = breakdown_by_label(ROWS)
    labels = set()
    for label, teacher, student in ROWS:
        labels.add(label)
    if set(by_label) != labels:
        print(f"NOT OK: every label needs a breakdown of its own, {', '.join(sorted(labels))}; got {', '.join(sorted(by_label))}")
        print("Keep one Counter for each label, in a dictionary.")
        sys.exit(1)
    if dict(by_label["access"]) != {"inherited": 3, "right": 1, "both wrong": 1}:
        print(f"NOT OK: the five access tickets are 3 inherited, 1 right, and 1 both wrong; got {dict(by_label['access'])}")
        sys.exit(1)
    together = Counter()
    for counts in by_label.values():
        together.update(counts)
    if together != breakdown(ROWS):
        print(f"NOT OK: the labels together have to give the breakdown of all the tickets; got {dict(together)}")
        sys.exit(1)

    print("the same breakdown, for each label:")
    for label in sorted(by_label):
        parts = []
        for name in NOTES:
            if by_label[label][name]:
                parts.append(f"{by_label[label][name]} {name}")
        print(f"  {label:<8}{sum(by_label[label].values())} tickets: {', '.join(parts)}")
    weak = by_label["access"]
    print(f"all {weak['inherited']} inherited errors are access tickets: the teacher gets {weak['right'] + weak['own']} of {sum(weak.values())} of them right")
    print("\nOK")
