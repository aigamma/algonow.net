"""Practice: change one behavior of the worked example.

When the canary stops a run, the next question is what changed. As the
file is written, moved counts the changed labels by what they were, so
it says that refund tickets changed, and not what they became. Change
moved so that it counts by the pair: what a label was, and what it
became.

Hint: a pair in round brackets can be the key of a dictionary:
counts[(old, new)] = counts.get((old, new), 0) + 1.

Expected: refund became billing for 3 tickets, and login became order
for 1.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import sys

# the labels of the ten canary tickets at the start, and on the day the run was stopped
CANARY = ["refund", "billing", "login", "refund", "order",
          "login", "refund", "billing", "order", "refund"]
TODAY = ["billing", "billing", "order", "billing", "order",
         "login", "billing", "billing", "order", "refund"]


def moved(before, now):
    """Your change goes here. As shipped: how many labels changed, by
    what the label was at the start."""
    counts = {}
    for old, new in zip(before, now, strict=True):
        if old != new:
            counts[old] = counts.get(old, 0) + 1
    return counts


if __name__ == "__main__":
    got = moved(["refund", "refund"], ["billing", "order"])
    if len(got) != 2:
        print(f"NOT OK: a label that became two other labels makes two entries: 2; got {len(got)}")
        sys.exit(1)
    got = moved(["refund", "login"], ["refund", "order"])
    if len(got) != 1:
        print(f"NOT OK: a label that stayed is not counted: 1 entry; got {len(got)}")
        sys.exit(1)
    got = moved(["refund"], ["billing"])
    if got != {("refund", "billing"): 1}:
        print(f"NOT OK: the key is what the label was, and then what it became; got {got!r}")
        sys.exit(1)

    counts = moved(CANARY, TODAY)
    changed = sum(counts.values())
    print(f"{len(CANARY)} canary tickets, {changed} of them with another label than at the start\n")
    print(f"{'was':<9}{'became':<9}tickets")
    for (old, new), count in sorted(counts.items(), key=lambda item: -item[1]):
        print(f"{old:<9}{new:<9}{count}")
    print("\nOK")
