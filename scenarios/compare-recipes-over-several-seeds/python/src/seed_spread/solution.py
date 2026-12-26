"""Worked example: compare two training recipes over several seeds.

Orbit fine-tunes a ticket classifier, and every recipe was trained and
evaluated once, with the seed 0. The new recipe got 812 of 1,000 answers
right where the old one got 798, and it shipped as the better one. Trained
again with the seed 1, the new recipe got 791 and the old one 809. Two
runs of one recipe differ by more than the two recipes did. This file
takes five seeds for each recipe, shows the spread beside the mean, and
counts in how many splits of the ten runs into two groups of five the
groups are as far apart as the two recipes are.

Input: three recipes with the right answers of five runs each, inline.
Output: new against old one seed at a time, the mean and the spread of
each recipe, and for each new recipe the share of the splits that are at
least as far apart.
Run alone: python solution.py
"""
import itertools

EXAMPLES = 1000     # the evaluation set: a run is its number of right answers
LIMIT = 0.05        # a difference counts as shown when the chance is below this

# The right answers of each recipe with the seeds 0, 1, 2, 3, and 4.
RUNS = {
    "old": [798, 809, 786, 803, 794],
    "new": [812, 791, 806, 799, 807],
    "wide": [824, 816, 830, 822, 819],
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
    """The share of all the ways to split the runs of both recipes into
    two groups of these sizes in which the groups are at least as far
    apart as the two recipes are. If the recipe made no difference, the
    names on the runs would mean nothing, and this is how often a gap so
    large would come from the names alone. Returns the share, and the two
    counts."""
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
    new = RUNS["new"]
    print(f"{len(RUNS)} recipes, {len(old)} seeds each; a run is the number of right answers of {EXAMPLES:,}")

    print(f"\n{'seed':<6}{'old':<6}{'new':<6}new against old")
    for seed, (one, other) in enumerate(zip(old, new)):
        note = ""
        if seed == 0:
            note = ", and this is what shipped"
        print(f"{seed:<6}{one:<6}{other:<6}{ahead(other - one)}{note}")

    print(f"\n{'recipe':<8}{'mean':<8}{'lowest':<8}highest")
    for name in RUNS:
        runs = RUNS[name]
        print(f"{name:<8}{percent(mean(runs)):<8.2f}{percent(min(runs)):<8.1f}{percent(max(runs)):.1f}")

    print(f"\n{'against old':<13}{'difference of the means':<25}{'splits as far apart':<21}chance")
    for name in ["new", "wide"]:
        share, far, splits = chance(old, RUNS[name])
        difference = f"{percent(mean(RUNS[name]) - mean(old)):+.2f} points"
        counted = f"{far} of {splits}"
        verdict = "not shown"
        if share < LIMIT:
            verdict = "shown"
        print(f"{name:<13}{difference:<25}{counted:<21}{share:.3f}, {verdict}")

    assert shipped(old, new) == 14 and new[1] < old[1], "ahead with the seed 0, and behind with the seed 1"
    assert chance(old, RUNS["wide"])[1:] == (2, 252), "every run of wide is above every run of old: only that split and its mirror are as far apart"
    assert chance(old, new)[0] > LIMIT, "the two recipes are no further apart than 96 of the 252 splits"
    assert chance(old, old)[0] == 1.0, "a recipe against itself: every split is at least as far apart as nothing"
    print("\nOK")
