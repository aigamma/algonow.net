"""Worked example: put a Wilson interval on a pass rate.

Orbit's nightly eval has 20 cases. The new prompt passed all 20, and the
dashboard said: pass rate 100%, plus or minus 0. The team read that as proof
and dropped the manual review. But twenty passes out of twenty do not show
that nothing fails: a prompt that fails one case in twenty passes all twenty
more than a third of the time. This file computes the interval that says so.

Input: the number of cases and how many of them passed, inline.
Output: for 17, 19, and 20 passes out of 20, the interval the dashboard
showed and the Wilson interval, and what they say about the release.
Run alone: python solution.py
"""
import math

Z95 = 1.96                              # this many standard errors on each side make a 95% interval
CASES = 20
PASSED = [17, 19, 20]                   # the old prompt, a prompt in between, and the new prompt


def textbook_interval(passed, total, z=Z95):
    """What the dashboard showed: the rate, plus or minus z standard errors."""
    rate = passed / total
    half = z * math.sqrt(rate * (1 - rate) / total)
    return rate - half, rate + half


def wilson_interval(passed, total, z=Z95):
    """The range of true pass rates that fit `passed` of `total`, with about
    95% confidence. It stays between 0 and 1, and it has width at 0% and 100%."""
    if total <= 0:
        raise ValueError("there are no cases to count")
    if not 0 <= passed <= total:
        raise ValueError(f"passed must be between 0 and {total}, got {passed}")
    extra = z * z                       # about 4: as if 2 more passes and 2 more failures had been seen
    center = (passed + extra / 2) / (total + extra)
    half = z * math.sqrt(passed * (total - passed) / total + extra / 4) / (total + extra)
    low, high = center - half, center + half
    if passed == total:
        high = 1.0                      # exactly 1 on paper; floating point can miss it by a hair
    return low, high


def overlap(first, second):
    """The part that two intervals share, or None when they are apart."""
    low, high = max(first[0], second[0]), min(first[1], second[1])
    if low > high:
        return None
    return low, high


def show(interval):
    """An interval as text, in percent."""
    low, high = interval
    return f"{low:.1%} to {high:.1%}"


if __name__ == "__main__":
    print(f"an eval of {CASES} cases, and the interval for the true pass rate")
    print(f"  {'passed':<8}{'rate':<9}{'what the dashboard showed':<28}Wilson")
    for passed in PASSED:
        rate = passed / CASES
        print(f"  {passed:<8}{rate:<9.1%}{show(textbook_interval(passed, CASES)):<28}{show(wilson_interval(passed, CASES))}")

    old, new = wilson_interval(PASSED[0], CASES), wilson_interval(CASES, CASES)
    low, high = new
    print(f"\nthe dashboard read {CASES} of {CASES} as {show(textbook_interval(CASES, CASES))}: no doubt left")
    print(f"a prompt that fails 1 case in 20 still passes all {CASES} in {0.95 ** CASES:.0%} of such evals")
    print(f"Wilson says the true rate may be as low as {low:.1%}: about 1 failure in {round(1 / (1 - low))}")
    print(f"{PASSED[0]} of {CASES} and {CASES} of {CASES} share {show(overlap(old, new))}: twenty cases cannot tell the two prompts apart")
    more = 10 * CASES
    old_more, new_more = wilson_interval(10 * PASSED[0], more), wilson_interval(more, more)
    print(f"on {more} cases the same rates give {show(old_more)} and {show(new_more)}, which share nothing")

    assert textbook_interval(CASES, CASES) == (1.0, 1.0), "the dashboard's interval has no width at 100%"
    assert textbook_interval(19, CASES)[1] > 1, "and for 19 of 20 it runs past 100%"
    assert 0.83 < low < 0.84 and high == 1.0
    assert overlap(old_more, new_more) is None
    print("\nOK")
