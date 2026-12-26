"""Worked example: add up a teacher's probabilities for a student with fewer classes.

Orbit's teacher sorts a support ticket into nine fine intents. The student
that will run on the phone has three classes: billing, access, and bug. To
distill, the teacher's nine probabilities have to become three. What shipped
took, for each student class, the largest probability among its intents, and
scaled the three numbers to add up to one. A class whose weight is spread
over several intents came out too small, and for some tickets the student
was taught the wrong class. This file adds the probabilities up.

Input: the student class of each teacher intent, and the teacher's
probabilities for four tickets, inline.
Output: the three probabilities for each ticket, added up and as shipped.
Run alone: python solution.py
"""
import math

# The student class of every teacher intent.
CLASS_OF = {
    "refund": "billing", "invoice": "billing", "dispute": "billing",
    "password": "access", "sso": "access", "locked": "access",
    "crash": "bug", "slow": "bug", "data loss": "bug",
}
# The teacher's probabilities for four tickets, in the order of CLASS_OF.
TICKETS = {
    "charged twice, and the invoice is wrong": [0.22, 0.20, 0.18, 0.30, 0.02, 0.01, 0.04, 0.02, 0.01],
    "cannot sign in after the reset": [0.01, 0.01, 0.00, 0.62, 0.08, 0.25, 0.02, 0.01, 0.00],
    "the app freezes and then loses my draft": [0.02, 0.01, 0.01, 0.28, 0.02, 0.02, 0.24, 0.20, 0.20],
    "refund for the outage last week": [0.50, 0.03, 0.02, 0.02, 0.01, 0.01, 0.20, 0.18, 0.03],
}


def merge(fine, class_of):
    """The student's probabilities: for each student class, the sum of the
    teacher's probabilities for the intents that belong to it."""
    if not math.isclose(sum(fine.values()), 1.0, abs_tol=1e-6):
        raise ValueError(f"the teacher's probabilities add up to {sum(fine.values()):.3f}, not to 1")
    merged = {}
    for label, share in fine.items():
        if label not in class_of:
            raise ValueError(f"the teacher label {label} has no student class")
        coarse = class_of[label]
        merged[coarse] = merged.get(coarse, 0.0) + share
    return merged


def merge_by_max(fine, class_of):
    """What shipped: for each student class the largest probability among its
    intents, and then the three scaled to add up to one."""
    best = {}
    for label, share in fine.items():
        coarse = class_of[label]
        best[coarse] = max(best.get(coarse, 0.0), share)
    total = sum(best.values())
    for coarse in best:
        best[coarse] = best[coarse] / total
    return best


def top(shares):
    """The class with the largest probability."""
    return max(shares, key=shares.get)


def show(shares):
    """Probabilities as text, with two decimals."""
    parts = []
    for name, share in shares.items():
        parts.append(f"{name} {share:.2f}")
    return ", ".join(parts)


if __name__ == "__main__":
    wrong = 0
    gap = 0.0
    for ticket, values in TICKETS.items():
        fine = dict(zip(CLASS_OF, values))
        added, shipped = merge(fine, CLASS_OF), merge_by_max(fine, CLASS_OF)
        note = ""
        if top(shipped) != top(added):
            wrong += 1
            note = "   the wrong class"
        for name in added:
            gap = max(gap, abs(shipped[name] - added[name]))
        print(ticket)
        print(f"  added up:   {show(added)}   -> {top(added)}")
        print(f"  as shipped: {show(shipped)}   -> {top(shipped)}{note}")
    print(f"\nwhat shipped teaches the student the wrong class for {wrong} of {len(TICKETS)} tickets")
    print(f"and it is off by up to {100 * gap:.1f} points in the probability of a class")

    first = merge(dict(zip(CLASS_OF, TICKETS["charged twice, and the invoice is wrong"])), CLASS_OF)
    assert math.isclose(first["billing"], 0.60) and top(first) == "billing"
    assert math.isclose(sum(first.values()), 1.0), "adding up keeps the total at 1"
    assert wrong == 2
    print("\nOK")
