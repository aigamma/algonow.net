"""Answer to the practice variation: every value of the set of sentinels
becomes None. Everything outside the marked region is the practice
starter, unchanged.
Run alone: python practice_answer.py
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


# --- answer begins ---
def clean(value):
    """A rating as it is, and None where the export wrote one of the
    sentinels."""
    if value in SENTINELS:
        return None
    return value
# --- answer ends ---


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
