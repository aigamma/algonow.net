"""Answer to the practice variation: what unevenly picked labels are
worth, as a number of labels of equal weight. Everything outside the
marked region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
import sys

LABELED = [    # id, the margin of the student, the chance it was picked with, agrees
    (1, 0.03, 1.0, False), (2, 0.08, 1.0, False), (3, 0.12, 1.0, True), (4, 0.17, 1.0, False),
    (5, 0.22, 0.5, True), (6, 0.27, 0.5, False), (9, 0.42, 0.5, False), (10, 0.47, 0.5, True),
    (14, 0.67, 0.25, True), (17, 0.81, 0.25, True), (20, 0.96, 0.25, True),
]


# --- answer begins ---
def effective(labeled):
    """A rule of thumb for what the labels are worth: the number of
    labels of equal weight that say about as much. It is the square of
    the sum of the weights, divided by the sum of their squares. No
    label is worth 0.0."""
    total, squares = 0.0, 0.0
    for number, margin, chance, agrees in labeled:
        weight = 1 / chance
        total += weight
        squares += weight * weight
    if squares == 0:
        return 0.0
    return total * total / squares
# --- answer ends ---


if __name__ == "__main__":
    got = effective([(1, 0.1, 1.0, True), (2, 0.1, 1.0, True), (3, 0.1, 1.0, False),
                     (4, 0.9, 0.25, True)])
    if not isinstance(got, float) or round(got, 4) != 2.5789:
        print(f"NOT OK: three labels with a weight of 1 and one with a weight of 4 count as {got}; "
              "the square of 7, over 1 + 1 + 1 + 16, is 2.5789")
        sys.exit(1)
    try:
        got = effective([])
    except ZeroDivisionError:
        got = "a ZeroDivisionError"
    if got != 0.0:
        print(f"NOT OK: without a label the count is {got}; no label is worth 0.0")
        sys.exit(1)
    counts = {}
    for number, margin, chance, agrees in LABELED:
        counts[1 / chance] = counts.get(1 / chance, 0) + 1
    for weight in counts:
        print(f"{counts[weight]:>2} labels with a weight of {weight}")
    print(f"{len(LABELED)} labels count as {effective(LABELED):.1f} labels of equal weight")
    print("OK")
