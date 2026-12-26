"""Practice: change one behavior of the worked example.

The worked example asks whether two recipes differ. Before it ships, the
team asks something narrower: is the new recipe ahead? This file has a
fourth recipe, thin, which is 2.2 points behind old, and behind it in
every run. Asked whether thin differs from old, the answer is a chance of
0.008, and somebody who reads only that number takes thin for an
improvement. As this file is written, chance counts the splits that are
at least as far apart, in either direction. Change it so that it counts
only the splits in which the second group is at least as far ahead of
the first as the second recipe is ahead of the first.

Hint: gap is above zero when the second group is ahead, and below zero
when it is behind. Without abs, a gap keeps its direction.

Expected: wide is ahead in 1 split of 252, new in 48, and thin in all
252: a recipe that is behind is never shown to be ahead.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import itertools
import sys

EXAMPLES = 1000     # the evaluation set: a run is its number of right answers
LIMIT = 0.05        # a difference counts as shown when the chance is below this

# The right answers of each recipe with the seeds 0, 1, 2, 3, and 4. The
# practice adds a fourth recipe, thin, every run of which is below old.
RUNS = {
    "old": [798, 809, 786, 803, 794],
    "new": [812, 791, 806, 799, 807],
    "wide": [824, 816, 830, 822, 819],
    "thin": [776, 781, 770, 779, 774],
}


def mean(values):
    """The mean of a list of numbers."""
    return sum(values) / len(values)


def shipped(first, second):
    """What shipped: the runs of the first seed, one against the other."""
    return second[0] - first[0]


def gap(first, second):
    """How far the second group is ahead of the first: the difference of
    the two means, times both sizes. That is a whole number, so two gaps
    can be compared exactly, and a tie is a tie."""
    return sum(second) * len(first) - sum(first) * len(second)


def chance(first, second):
    """Your change goes here. As shipped the splits are counted that are
    at least as far apart as the two recipes, in either direction."""
    observed = abs(gap(first, second))
    pooled = first + second
    far = 0
    splits = 0
    for picked in itertools.combinations(range(len(pooled)), len(first)):
        one = []
        other = []
        for place, value in enumerate(pooled):
            if place in picked:
                one.append(value)
            else:
                other.append(value)
        splits += 1
        if abs(gap(one, other)) >= observed:
            far += 1
    return far / splits, far, splits


def percent(right):
    """A number of right answers as a percentage of the examples."""
    return 100 * right / EXAMPLES


def ahead(right):
    """A difference in right answers in words: so many points ahead or
    behind."""
    if right > 0:
        return f"{percent(right):.1f} points ahead"
    if right < 0:
        return f"{percent(-right):.1f} points behind"
    return "level"


if __name__ == "__main__":
    old = RUNS["old"]
    got = chance(old, RUNS["wide"])[1:]
    if got != (1, 252):
        print(f"NOT OK: one split of 252 puts the second group as far ahead as wide is; got {got!r}")
        sys.exit(1)
    got = chance(old, RUNS["thin"])[1:]
    if got != (252, 252):
        print(f"NOT OK: thin is behind in every run, so every split is at least as far ahead as it is; got {got!r}")
        sys.exit(1)
    got = chance(RUNS["new"], old)[1:]
    if got != (208, 252):
        print(f"NOT OK: old is 0.5 points behind new, and 208 of the 252 splits are at least as far ahead as that; got {got!r}")
        sys.exit(1)

    print(f"{len(RUNS)} recipes, {len(old)} seeds each; the question is whether a recipe is ahead of old")
    print(f"\n{'against old':<13}{'the means':<21}{'splits as far ahead':<21}chance")
    for name in ["new", "wide", "thin"]:
        share, far, splits = chance(old, RUNS[name])
        counted = f"{far} of {splits}"
        verdict = "not shown to be ahead"
        if share < LIMIT:
            verdict = "ahead"
        print(f"{name:<13}{ahead(mean(RUNS[name]) - mean(old)):<21}{counted:<21}{share:.3f}, {verdict}")
    print("\nOK")
