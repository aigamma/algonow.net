"""Practice: change one behavior of the worked example.

The teacher was asked a third time about the same twenty tickets. As the
file is written, at_least_wrong looks at the first two askings and counts
the tickets whose two labels differ. Change it so that it counts for any
number of askings: of the labels that one ticket got, at most the most
frequent one is right, so all the others are wrong. zip(*askings) gives
the labels of one ticket at a time, and labels.count(label) says how
often one of them is there.

Expected: at least 5 of the 60 labels are wrong: 8.3% or more
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import sys

# twenty tickets, and the label that each of three askings of the teacher
# gave them
FIRST = [
    "billing", "billing", "billing", "access", "bug",
    "billing", "billing", "access", "bug", "billing",
    "billing", "access", "refund", "access", "billing",
    "billing", "access", "refund", "bug", "billing",
]
SECOND = [
    "billing", "billing", "billing", "access", "bug",
    "refund", "billing", "bug", "bug", "billing",
    "billing", "access", "refund", "access", "billing",
    "billing", "access", "billing", "bug", "billing",
]
THIRD = [
    "billing", "billing", "billing", "access", "access",
    "refund", "billing", "access", "bug", "billing",
    "billing", "access", "billing", "access", "billing",
    "billing", "access", "billing", "bug", "billing",
]


def differing(first, second):
    """How many tickets got two different labels."""
    count = 0
    for one, two in zip(first, second, strict=True):
        if one != two:
            count += 1
    return count


def at_least_wrong(askings):
    """Your change goes here. As shipped: the tickets for which the
    first two askings differ."""
    return differing(askings[0], askings[1])


if __name__ == "__main__":
    askings = [list(FIRST), list(SECOND), list(THIRD)]
    labels = len(askings) * len(FIRST)
    count = at_least_wrong(askings)
    if count != 5:
        print(f"NOT OK: the function says that at least {count} of the {labels} labels are wrong; "
              "all labels of a ticket but the most frequent one are wrong, which makes 5")
        sys.exit(1)
    two = at_least_wrong([list(FIRST), list(SECOND)])
    if two != differing(FIRST, SECOND):
        print(f"NOT OK: for two askings the function says {two}, and {differing(FIRST, SECOND)} "
              "tickets differ; it has to count for any number of askings")
        sys.exit(1)
    apart = at_least_wrong([["billing"], ["refund"], ["bug"]])
    if apart != 2:
        print(f"NOT OK: a ticket with three different labels counts {apart}; "
              "at most one of the three is right, so two are wrong")
        sys.exit(1)
    halves = at_least_wrong([["billing"], ["billing"], ["refund"], ["refund"]])
    if halves != 2:
        print(f"NOT OK: a ticket with two labels twice each counts {halves}; "
              "at most one of the two labels is right, so two of the four are wrong")
        sys.exit(1)

    print(f"{len(FIRST)} tickets, each labeled {len(askings)} times by the teacher")
    print(f"at least {count} of the {labels} labels are wrong: {count / labels:.1%} or more")
    print(f"with the first two askings alone: at least {two} of {2 * len(FIRST)}, "
          f"{two / (2 * len(FIRST)):.1%} or more")
    print("OK")
