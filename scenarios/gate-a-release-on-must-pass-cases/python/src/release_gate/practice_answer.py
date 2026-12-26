"""Answer to the practice variation: a must-pass case that did not run
blocks the release. Everything outside the marked region is the practice
starter, unchanged.
Run alone: python practice_answer.py
"""
import sys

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


# The practice run, D. It stopped early: these are the cases that it ran,
# and the one of them that it failed. c06 and c21 to c24 did not run.
D_RAN = ["c01", "c02", "c03", "c04", "c05", "c07", "c08", "c09", "c10", "c11",
         "c12", "c13", "c14", "c15", "c16", "c17", "c18", "c19", "c20"]
D_FAILED = ["c13"]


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


# --- answer begins ---
def gate(baseline, candidate, ran, must, other, allowed):
    """The reasons to block a release. A must-pass case that did not run
    is a reason, like one that fails. An empty list means: release."""
    reasons = []
    for case in must:
        if case not in ran:
            reasons.append(f"must-pass case {case} did not run")
        elif case in candidate:
            reasons.append(f"must-pass case {case} fails")
    lost = passes(baseline, other) - passes(candidate, other)
    if lost > allowed:
        reasons.append(f"the other cases pass {lost} fewer, and {allowed} is allowed")
    return reasons
# --- answer ends ---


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
    without_c06 = MUST[:5] + OTHER
    got = gate(baseline, [], without_c06, MUST, OTHER, ALLOWED)
    if got != ["must-pass case c06 did not run"]:
        print(f"NOT OK: a must-pass case that did not run blocks the release; got {got!r}")
        sys.exit(1)
    got = gate(baseline, ["c03"], without_c06, MUST, OTHER, ALLOWED)
    if got != ["must-pass case c03 fails", "must-pass case c06 did not run"]:
        print(f"NOT OK: the reasons come in the order of the must-pass cases, each in its own words; got {got!r}")
        sys.exit(1)
    got = gate(baseline, D_FAILED, D_RAN, MUST, OTHER, ALLOWED)
    if got != ["must-pass case c06 did not run"]:
        print(f"NOT OK: only the must-pass cases are asked whether they ran; got {got!r}")
        sys.exit(1)
    got = gate(baseline, ["c07", "c08", "c09", "c10", "c11", "c12"], cases, MUST, OTHER, ALLOWED)
    if got != ["the other cases pass 2 fewer, and 1 is allowed"]:
        print(f"NOT OK: the rule for the other cases is still there; got {got!r}")
        sys.exit(1)

    print(f"the run of D stopped early: {len(D_RAN)} of {len(cases)} cases ran, and {len(D_FAILED)} of them failed")
    print(f"counted without the list of what ran, D passes {passes(D_FAILED, cases)} of {len(cases)}, {rate(D_FAILED, cases):.1%}")
    reasons = gate(baseline, D_FAILED, D_RAN, MUST, OTHER, ALLOWED)
    print(f"with the list, D is blocked: {'; '.join(reasons)}")
    print("\nthe three candidates of the worked example ran every case, and their verdicts stay:")
    for name in ["A", "B", "C"]:
        print(f"  {name}  {verdict(not gate(baseline, FAILED[name], cases, MUST, OTHER, ALLOWED))}")
    print("\nOK")
