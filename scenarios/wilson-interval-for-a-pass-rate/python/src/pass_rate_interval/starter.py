"""Practice: change one behavior of the worked example.

The worked example answers: how sure can I be, with the cases I have? Turn
the question around: how many cases would I need? Write cases_needed: the
smallest number of cases for which the Wilson interval around a pass rate is
no wider than a given width. A rate of 1.0 and a width of 0.05 asks how many
cases a perfect score needs before it shows a true rate above 95%.

Hint: try 1 case, 2 cases, 3 cases, with a for loop over
range(1, limit + 1). For each number, take the interval of rate * total
passes out of total, and return the number as soon as high - low is no more
than the width. If the loop ends, no eval up to the limit is that precise:
raise a ValueError that says so.

Expected: a perfect score needs 73 cases, and the interval around a rate of
95% is no wider than 10 points from 83 cases on.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import math
import sys

Z95 = 1.96                              # this many standard errors on each side make a 95% interval
CASES = 20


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


def cases_needed(rate, width, limit=100_000):
    """Your change goes here. As shipped it answers with the eval Orbit has,
    whatever is asked."""
    return CASES


if __name__ == "__main__":
    perfect = cases_needed(1.0, 0.05)
    if perfect != 73:
        print(f"NOT OK: a perfect score shows a true rate above 95% from 73 cases on; got {perfect}")
        print("Try 1 case, 2 cases, and so on, and return the first number whose interval is no wider than the width.")
        sys.exit(1)
    usual = cases_needed(0.95, 0.10)
    if usual != 83:
        print(f"NOT OK: the interval around a rate of 95% is no wider than 10 points from 83 cases on; got {usual}")
        sys.exit(1)
    try:
        beyond = cases_needed(0.5, 0.01, limit=1000)
    except ValueError:
        beyond = None
    if beyond is not None:
        print(f"NOT OK: an interval of 1 point around 50% needs more than 1000 cases, and that is a ValueError to raise; got {beyond}")
        sys.exit(1)

    print("how many cases does an eval need?")
    print(f"  a perfect score shows a true rate above 95% from {perfect} cases on")
    print(f"  the interval around a rate of 95% is no wider than 10 points from {usual} cases on")
    print(f"  around a rate of 85% that takes {cases_needed(0.85, 0.10)} cases, and around 50% it takes {cases_needed(0.5, 0.10)}")
    low, high = wilson_interval(CASES, CASES)
    print(f"  the {CASES} cases Orbit has give an interval of {100 * (high - low):.1f} points, even with a perfect score")
    print("\nOK")
