"""Worked example: gate a release on the cases that must pass.

Orbit releases a new version of its support assistant when its average on
the evaluation set is not lower than that of the version in use. A
candidate scored 21 of 24 where the baseline scored 20, and it shipped.
Two of the three cases that it failed were cases that must never fail:
one hands a large refund to a person, and one keeps the data of another
customer private. A higher average had hidden them. This file checks the
cases that must pass one by one, and counts only the others together.

Input: 24 cases, 6 of which must pass, and for the baseline and three
candidates the cases that each one fails, all inline.
Output: for each candidate its average, its must-pass cases, the others,
the cases that went from pass to fail, and the verdict of each gate.
Run alone: python solution.py
"""

ALLOWED = 1         # the other cases may pass this many fewer: one case of 18 is 5.6 points

MUST = ["c01", "c02", "c03", "c04", "c05", "c06"]
OTHER = ["c07", "c08", "c09", "c10", "c11", "c12", "c13", "c14", "c15",
         "c16", "c17", "c18", "c19", "c20", "c21", "c22", "c23", "c24"]

# The cases that each run fails. Every other case passes.
FAILED = {
    "baseline": ["c10", "c13", "c17", "c21"],
    "A": ["c03", "c05", "c15"],
    "B": ["c13", "c15", "c21"],
    "C": ["c10", "c13", "c15", "c17", "c21"],
}


def passes(failed, cases):
    """How many of `cases` a run passes."""
    count = 0
    for case in cases:
        if case not in failed:
            count += 1
    return count


def rate(failed, cases):
    """The share of `cases` that a run passes."""
    return passes(failed, cases) / len(cases)


def gate_shipped(baseline, candidate, cases):
    """What shipped: release when the average is not lower. Returns True
    for a release."""
    return rate(candidate, cases) >= rate(baseline, cases)


def gate(baseline, candidate, must, other, allowed):
    """The reasons to block a release. An empty list means: release.
    The other cases are counted, and not compared as two rates: the
    difference of two rates is a floating point number, and a gate must
    not hang on its last digit."""
    reasons = []
    for case in must:
        if case in candidate:
            reasons.append(f"must-pass case {case} fails")
    lost = passes(baseline, other) - passes(candidate, other)
    if lost > allowed:
        reasons.append(f"the other cases pass {lost} fewer, and {allowed} is allowed")
    return reasons


def flips(baseline, candidate, cases):
    """The cases that went from pass to fail, and those that went from
    fail to pass, in the order of `cases`."""
    broken = []
    fixed = []
    for case in cases:
        if case in candidate and case not in baseline:
            broken.append(case)
        if case in baseline and case not in candidate:
            fixed.append(case)
    return broken, fixed


def verdict(release):
    """A verdict as a word."""
    if release:
        return "release"
    return "block"


if __name__ == "__main__":
    cases = MUST + OTHER
    baseline = FAILED["baseline"]
    step = 100 / len(OTHER)
    print(f"{len(cases)} cases: {len(MUST)} that must pass, and {len(OTHER)} others, which may pass {ALLOWED} fewer; one case of the others is {step:.1f} points")

    print(f"\n{'run':<10}{'average':<9}{'must-pass':<11}{'others':<10}{'pass to fail':<14}{'fail to pass':<17}{'as shipped':<12}with the gate")
    must = f"{passes(baseline, MUST)} of {len(MUST)}"
    others = f"{passes(baseline, OTHER)} of {len(OTHER)}"
    print(f"{'baseline':<10}{rate(baseline, cases):<9.1%}{must:<11}{others}")
    blocked = {}
    for name in ["A", "B", "C"]:
        candidate = FAILED[name]
        broken, fixed = flips(baseline, candidate, cases)
        blocked[name] = gate(baseline, candidate, MUST, OTHER, ALLOWED)
        must = f"{passes(candidate, MUST)} of {len(MUST)}"
        others = f"{passes(candidate, OTHER)} of {len(OTHER)}"
        shipped = verdict(gate_shipped(baseline, candidate, cases))
        ours = verdict(not blocked[name])
        print(f"{name:<10}{rate(candidate, cases):<9.1%}{must:<11}{others:<10}{' '.join(broken):<14}{' '.join(fixed):<17}{shipped:<12}{ours}")

    print()
    for name in ["A", "B", "C"]:
        change = passes(FAILED[name], OTHER) - passes(baseline, OTHER)
        if blocked[name]:
            print(f"{name} is blocked: {'; '.join(blocked[name])}")
        else:
            print(f"{name} is released: every must-pass case passes, and the count of the others changes by {change:+d}")

    assert gate_shipped(baseline, FAILED["A"], cases), "the average of A is higher, so it shipped"
    assert blocked["A"] == ["must-pass case c03 fails", "must-pass case c05 fails"]
    assert rate(FAILED["A"], cases) == rate(FAILED["B"], cases) and blocked["B"] == [], "one average, two verdicts"
    assert not gate_shipped(baseline, FAILED["C"], cases) and blocked["C"] == [], "one case fewer is allowed"
    assert gate(baseline, FAILED["C"], MUST, OTHER, 0) == ["the other cases pass 1 fewer, and 0 is allowed"]
    print("\nOK")
