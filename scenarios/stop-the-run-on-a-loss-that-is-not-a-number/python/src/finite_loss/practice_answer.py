"""Answer to the practice variation: the lowest loss among the losses
that are finite numbers. Everything outside the marked region is the
practice starter, unchanged.
Run alone: python practice_answer.py
"""
import math
import sys

NAN = float("nan")      # the float that stands for "not a number"
INF = float("inf")      # the float for infinity
# the losses of a run that was started again: the first one is logged before there is anything to average
LOSSES = [NAN, 1.21, 1.14, 1.19, 1.08, 1.11]


# --- answer begins ---
def best(losses):
    """The step with the lowest loss among the losses that are finite
    numbers, counted from 1, and None when there is none. Of equal
    losses, the earlier step."""
    found = None
    for step, loss in enumerate(losses, start=1):
        if math.isfinite(loss) and (found is None or loss < losses[found - 1]):
            found = step
    return found
# --- answer ends ---


if __name__ == "__main__":
    got = best([NAN, 2.0, 1.5, 1.8])
    if got != 3:
        print(f"NOT OK: the lowest loss is 1.5, at step 3; a loss that is not a number is passed over; got {got!r}")
        sys.exit(1)
    got = best([3.0, -INF, 2.0])
    if got != 3:
        print(f"NOT OK: minus infinity is no loss to keep, so the best step is 3; got {got!r}")
        sys.exit(1)
    got = best([NAN, INF])
    if got is not None:
        print(f"NOT OK: with no finite loss there is no best step: None; got {got!r}")
        sys.exit(1)

    print(f"{len(LOSSES)} losses of a run that was started again\n")
    print(f"{'step':<6}loss")
    for step, loss in enumerate(LOSSES, start=1):
        print(f"{step:<6}{loss:.2f}")
    step = best(LOSSES)
    print(f"\nthe lowest loss is {LOSSES[step - 1]:.2f}, at step {step}")
    print("\nOK")
