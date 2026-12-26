"""Worked example: notice a changed teacher with a canary set.

Orbit labels support tickets with a large teacher model, to train a
small student on the labels. The run takes four days, one part a day.
The teacher is called by a name, and on the third day another model
stood behind that name. The script that shipped checked the name, which
was the same, and went on. Half of the labels come from a teacher that
files refund tickets under billing, and the student learned two rules
for the same tickets.

The rule: keep a small fixed set of tickets, the canary set, with the
labels that the teacher gave at the start. Before each part, label them
again and count how many labels are the same. Below the limit, stop.

Input: ten canary labels from the start, and for each of four parts the
name of the teacher and the ten labels that it gave that day. All inline.
Output: each part with the decision as shipped and by the rule.
Run alone: python solution.py
"""

NAME = "teacher-large"
CANARY = ["refund", "billing", "login", "refund", "order",
          "login", "refund", "billing", "order", "refund"]
PARTS = [
    ("monday", "teacher-large", ["refund", "billing", "login", "refund", "order",
                                 "login", "refund", "billing", "order", "refund"]),
    ("tuesday", "teacher-large", ["refund", "billing", "login", "refund", "order",
                                  "billing", "refund", "billing", "order", "refund"]),
    ("wednesday", "teacher-large", ["billing", "billing", "login", "billing", "order",
                                    "login", "billing", "billing", "order", "billing"]),
    ("thursday", "teacher-large", ["billing", "billing", "order", "billing", "order",
                                   "login", "billing", "billing", "order", "refund"]),
]
LIMIT = 0.8         # the run goes on from this share of same labels


def same_name(name):
    """What shipped: the run goes on when the teacher still has the name
    that it had at the start."""
    return name == NAME


def same(before, now):
    """How many canary tickets get the label that they got at the start.
    With strict=True, zip raises a ValueError when one list is shorter,
    where it would stop at the end of the shorter list without a word."""
    count = 0
    for old, new in zip(before, now, strict=True):
        if old == new:
            count += 1
    return count


def goes_on(before, now, limit):
    """Whether the run goes on: the share of same labels reaches the limit."""
    if not before:
        raise ValueError("the canary set is empty")
    return same(before, now) / len(before) >= limit


if __name__ == "__main__":
    print(f"{len(CANARY)} canary tickets, labeled again before each part of the run;",
          f"the run goes on when at least {LIMIT} of the labels are the same\n")
    print(f"{'part':<11}{'teacher':<15}{'as shipped':<12}{'same labels':<13}by the rule")
    ran, stopped, late = [], None, 0
    for day, name, labels in PARTS:
        was = "go" if same_name(name) else "stop"
        now = "go" if goes_on(CANARY, labels, LIMIT) else "stop"
        count = f"{same(CANARY, labels)} of {len(CANARY)}"
        print(f"{day:<11}{name:<15}{was:<12}{count:<13}{now}")
        if now == "stop" and stopped is None:
            stopped = day
        if stopped is None:
            ran.append(day)
        if was == "go" and now == "stop":
            late += 1

    print(f"\nas shipped: {len(PARTS)} of {len(PARTS)} parts run,",
          f"{late} of them after the canary fell under the limit")
    print(f"by the rule: the run stops before {stopped}, after {len(ran)} of {len(PARTS)} parts")

    assert same(CANARY, CANARY) == len(CANARY), "a list agrees with itself in every place"
    assert same(CANARY, PARTS[1][2]) == 9, "on tuesday one label of ten differs"
    assert goes_on(CANARY, PARTS[1][2], LIMIT), "which is over the limit, so the run goes on"
    assert same(CANARY, PARTS[2][2]) == 6, "on wednesday four refund tickets are under billing"
    assert ran == ["monday", "tuesday"] and stopped == "wednesday" and late == 2
    print("\nOK")
