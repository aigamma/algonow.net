"""Worked example: stop the run on a loss that is not a number.

Orbit's fine tuning loop has a check: stop when the loss is over 10.
At step 7 a bad batch made the loss NaN, which is the float for "not a
number". The check asked whether NaN is over 10, the answer was False,
and the run went on. From then on every weight and every loss was NaN,
and the run burned its hours for nothing. This file asks first whether
the loss is a finite number at all.

Input: the loss after each of twelve steps, and the limit, inline.
Output: what three comparisons with NaN give; then each step with the
answer of the check that shipped and of the rule; then where each of
them stops.
Run alone: python solution.py
"""
import math

NAN = float("nan")      # the float that stands for "not a number"
LOSSES = [2.31, 1.87, 1.52, 1.31, 1.18, 1.09, NAN, NAN, NAN, NAN, NAN, NAN]
LIMIT = 10.0            # the run stops when the loss is over this


def over_limit(loss, limit):
    """What shipped: a loss is bad when it is over the limit."""
    return loss > limit


def is_bad(loss, limit):
    """A loss is bad when it is not a finite number, or when it is over
    the limit. NaN and both infinities are not finite."""
    return not math.isfinite(loss) or loss > limit


def first_bad(losses, limit, bad):
    """The first step with a bad loss, counted from 1, or None when no
    loss is bad. `bad` is the function that says what a bad loss is."""
    for step, loss in enumerate(losses, start=1):
        if bad(loss, limit):
            return step
    return None


def last_good(losses, limit):
    """The step whose checkpoint is kept: the last step before the first
    bad loss, or None when there is no such step."""
    stop = first_bad(losses, limit, is_bad)
    kept = len(losses) if stop is None else stop - 1
    return kept if kept > 0 else None


if __name__ == "__main__":
    print(f"nan > {LIMIT}: {NAN > LIMIT}    nan < {LIMIT}: {NAN < LIMIT}    nan == nan: {NAN == NAN}")

    print(f"\n{'step':<6}{'loss':<8}{'as shipped':<12}by the rule")
    for step, loss in enumerate(LOSSES, start=1):
        shipped = "stop" if over_limit(loss, LIMIT) else "go on"
        ruled = "stop" if is_bad(loss, LIMIT) else "go on"
        print(f"{step:<6}{loss:<8.2f}{shipped:<12}{ruled}")

    stop = first_bad(LOSSES, LIMIT, is_bad)
    kept = last_good(LOSSES, LIMIT)
    wasted = len(LOSSES) - stop + 1
    print(f"\nas shipped: the check never says stop, and {wasted} steps run on a loss that is not a number")
    print(f"by the rule: stop at step {stop}, and keep the checkpoint of step {kept},",
          f"with a loss of {LOSSES[kept - 1]:.2f}")

    assert first_bad(LOSSES, LIMIT, over_limit) is None, "what shipped never fires: no comparison with NaN is true"
    assert stop == 7 and kept == 6, "the rule stops at the first loss that is not a number"
    assert not NAN > LIMIT and not NAN < LIMIT and NAN != NAN, "NaN is not over, not under, and not equal to itself"
    assert is_bad(float("inf"), LIMIT) and is_bad(10.5, LIMIT), "infinity and a loss over the limit are bad too"
    assert not is_bad(LIMIT, LIMIT), "a loss on the limit is not over it"
    print("\nOK")
