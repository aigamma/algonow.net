"""Worked example: tell inherited errors from the student's own.

Orbit distilled a large intent classifier into a small one. The report had
two numbers: the teacher gets 75% of twenty test tickets right and the
student 70%. Five points were lost, and the plan was to distill for longer.
This file looks at every ticket instead. Where the student is wrong, is it
giving the teacher's wrong answer, or is the teacher right there? Only the
second kind of error can be cured by copying the teacher better.

Input: twenty test tickets, inline, each with its label, the teacher's
answer, and the student's answer.
Output: the two numbers that shipped, and what happened on the tickets.
Run alone: python solution.py
"""
from collections import Counter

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


def share_right(rows, who):
    """What shipped looked at: the part of the tickets that the teacher or
    the student gets right. `who` is TEACHER or STUDENT."""
    if not rows:
        raise ValueError("there are no tickets to score")
    right = 0
    for row in rows:
        if row[who] == row[0]:
            right += 1
    return right / len(rows)


if __name__ == "__main__":
    total = len(ROWS)
    teacher, student = share_right(ROWS, TEACHER), share_right(ROWS, STUDENT)
    print(f"{total} test tickets, answered by the teacher and by the student\n")
    print("what shipped reported:")
    print(f"  the teacher is right on {teacher:.0%}, the student on {student:.0%}: {100 * (teacher - student):.0f} points lost\n")

    counts = breakdown(ROWS)
    print("what happened, ticket by ticket:")
    for name, note in NOTES.items():
        print(f"  {name:<11}{counts[name]:>3}   {note}")
    errors = counts["inherited"] + counts["own"] + counts["both wrong"]
    agree = counts["right"] + counts["inherited"]
    print(f"the student agrees with the teacher on {agree} of {total} tickets ({agree / total:.0%})")
    print(f"of the student's {errors} errors, {counts['inherited']} are inherited and {counts['own']} are its own")
    print(f"a perfect copy of the teacher would get {counts['right'] + counts['own']} of {total} right, and the student gets {counts['right'] + counts['fixed']}")

    assert sum(counts.values()) == total, "every ticket has exactly one outcome"
    assert (counts["right"] + counts["own"]) / total == teacher and (counts["right"] + counts["fixed"]) / total == student
    assert (counts["inherited"], counts["own"]) == (3, 2), "more of the errors are inherited than are the student's own"
    print("\nOK")
