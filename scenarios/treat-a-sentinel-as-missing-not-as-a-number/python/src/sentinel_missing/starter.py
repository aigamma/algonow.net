"""Practice: change one behavior of the worked example.

A second source writes its sentinel in another way: the web app writes
-1 where a user gave no rating, and the mobile app writes 0. As the
file is written, clean knows -1 only, as the worked example does, so a
0 from the mobile app counts as a rating of zero stars. Change clean so
that every value in SENTINELS becomes None.

Hint: value in SENTINELS is true when the value is one of the values of
the set.

Expected: 3 of 4 answers kept.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import sys

RATINGS = {
    "refund steps": [5, 0, 4, -1, 5],
    "change the plan": [4, 0, 0, 5, -1],
    "reset a password": [5, 4, 5, 4, 5],
    "export the data": [2, 1, 0, 3, 2],
}
SENTINELS = {-1, 0}     # no rating, as the web app writes it and as the mobile app writes it
KEEP = 4.0              # an answer is kept from this mean on


def clean(value):
    """Your change goes here. As shipped: a rating as it is, and None
    where the export wrote -1."""
    if value == -1:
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
    got = clean(0)
    if got is not None:
        print(f"NOT OK: a 0 from the mobile app is no rating: None; got {got!r}")
        sys.exit(1)
    got = clean(-1)
    if got is not None:
        print(f"NOT OK: a -1 from the web app is still no rating: None; got {got!r}")
        sys.exit(1)
    got = clean(1)
    if got != 1:
        print(f"NOT OK: one star is a rating, and it stays: 1; got {got!r}")
        sys.exit(1)

    print(f"{len(RATINGS)} answers; -1 and 0 stand for no rating;",
          f"an answer is kept from a mean of {KEEP}\n")
    print(f"{'answer':<19}{'exported':<20}by the rule")
    count_kept = 0
    for answer, ratings in RATINGS.items():
        mean, count = mean_of(ratings)
        ruled = "no rating" if mean is None else f"{mean:.2f} from {count}"
        print(f"{answer:<19}{str(ratings):<20}{ruled:<13}{'keep' if kept(mean) else 'drop'}")
        count_kept += kept(mean)
    print(f"\n{count_kept} of {len(RATINGS)} answers kept")
    print("\nOK")
