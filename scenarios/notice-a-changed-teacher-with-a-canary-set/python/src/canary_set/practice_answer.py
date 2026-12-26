"""Answer to the practice variation: the changed labels are counted by
the pair of what a label was and what it became. Everything outside the
marked region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
import sys

# the labels of the ten canary tickets at the start, and on the day the run was stopped
CANARY = ["refund", "billing", "login", "refund", "order",
          "login", "refund", "billing", "order", "refund"]
TODAY = ["billing", "billing", "order", "billing", "order",
         "login", "billing", "billing", "order", "refund"]


# --- answer begins ---
def moved(before, now):
    """How many labels changed, by the pair of what the label was at the
    start and what it became."""
    counts = {}
    for old, new in zip(before, now, strict=True):
        if old != new:
            counts[(old, new)] = counts.get((old, new), 0) + 1
    return counts
# --- answer ends ---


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
