"""Worked example: treat a sentinel as missing, and not as a number.

Orbit picks answers for its next fine tune by how users rated them: an
answer is kept when its mean rating is 4 stars or more. The export of
the ratings writes -1 where a user gave no rating. Such a value, which
stands for no value, is called a sentinel. The script that shipped took
the mean of each list as it was exported, so every -1 counted as a
rating of minus one star, and answers that every rater liked were
dropped because some users had not rated at all.

Input: six answers with five exported ratings each, the sentinel, and
the mean from which an answer is kept. All inline.
Output: each answer with its mean and its decision, as shipped and by
the rule.
Run alone: python solution.py
"""

RATINGS = {
    "refund steps": [5, -1, 4, -1, 5],
    "reset a password": [5, 4, 5, 4, 5],
    "change the plan": [4, -1, -1, 5, -1],
    "export the data": [2, 1, -1, 3, 2],
    "delete an account": [-1, -1, -1, -1, -1],
    "invoice by mail": [4, 4, -1, 3, 4],
}
MISSING = -1        # what the export writes where a user gave no rating
KEEP = 4.0          # an answer is kept from this mean on


def mean_as_shipped(ratings):
    """What shipped: the mean of the list as it was exported, in which
    every -1 counts as a rating."""
    return sum(ratings) / len(ratings)


def clean(value):
    """A rating as it is, and None where the export wrote the sentinel."""
    if value == MISSING:
        return None
    return value


def mean_of(ratings):
    """The mean of the ratings that are present, and how many there are.
    With no rating present there is no mean: None, and a count of 0."""
    present = []
    for value in ratings:
        rating = clean(value)
        if rating is not None:
            present.append(rating)
    if not present:
        return None, 0
    return sum(present) / len(present), len(present)


def kept(mean):
    """Whether an answer with this mean is kept. No mean, no decision to
    keep: the test for None comes first, so None is never compared."""
    return mean is not None and mean >= KEEP


if __name__ == "__main__":
    print(f"{len(RATINGS)} answers with 5 exported ratings each; {MISSING} stands for no rating;",
          f"an answer is kept from a mean of {KEEP}\n")
    print(f"{'answer':<19}{'exported':<22}{'as shipped':<13}by the rule")
    kept_shipped, kept_ruled, unrated = 0, 0, 0
    for answer, ratings in RATINGS.items():
        shipped = mean_as_shipped(ratings)
        mean, count = mean_of(ratings)
        ruled = "no rating" if mean is None else f"{mean:.2f} from {count}"
        was = "keep" if kept(shipped) else "drop"
        now = "keep" if kept(mean) else "drop"
        print(f"{answer:<19}{str(ratings):<22}{shipped:<6.2f}{was:<7}{ruled:<13}{now}")
        kept_shipped += kept(shipped)
        kept_ruled += kept(mean)
        unrated += mean is None

    print(f"\nas shipped: {kept_shipped} of {len(RATINGS)} answers kept")
    print(f"by the rule: {kept_ruled} of {len(RATINGS)} answers kept;",
          f"answers with no rating at all: {unrated}")

    assert mean_of([5, -1, 4, -1, 5]) == (14 / 3, 3), "the mean of the ratings that are present"
    assert mean_of([-1, -1]) == (None, 0), "with no rating there is no mean"
    assert mean_of([5, 4, 5])[0] == mean_as_shipped([5, 4, 5]), "nothing missing: both agree"
    assert kept(None) is False, "an answer with no rating is not kept"
    assert (kept_shipped, kept_ruled, unrated) == (1, 3, 1)
    print("\nOK")
