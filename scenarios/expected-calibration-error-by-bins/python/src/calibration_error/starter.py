"""Practice: change one behavior of the worked example.

Bins of equal width can be nearly empty: confidences crowd together, so one
bin holds most of the predictions and another holds one. Write
equal_count_ece: it sorts the predictions by confidence, cuts them into
`bins` groups that each hold the same number of predictions, and computes the
calibration error over those groups.

Hint: sorted(predictions) orders the pairs by confidence, lowest first. With
size = len(ordered) // bins, the groups are ordered[start:start + size] for
start in range(0, len(ordered), size). The gap of one group is the worked
function with one bin: expected_calibration_error(group, 1). Weight each gap
by the group's share of the predictions and add them up. Raise ValueError
when the predictions do not split evenly.

Expected: with 4 bins of 3 predictions the error is 0.153, where 5 bins of
equal width gave 0.250. Run alone: python starter.py   (it prints NOT OK
until the change is made)
"""
import sys

# One prediction per ticket, in ticket order: (confidence, was it right).
PREDICTIONS = [
    (0.83, True), (0.44, True), (0.66, False), (1.00, True),
    (0.46, False), (0.72, True), (0.82, False), (0.42, True),
    (0.62, True), (0.85, False), (0.48, True), (0.70, True),
]
BINS = 5


def bin_index(confidence, bins):
    """Which of `bins` equal-width bins a confidence falls in, counting from 0.
    A confidence of exactly 1.0 belongs to the last bin."""
    if not 0.0 <= confidence <= 1.0:
        raise ValueError(f"confidence {confidence} is not between 0 and 1")
    position = round(confidence * bins, 9)      # 0.29 * 100 is 28.999999999999996 without this
    return min(int(position), bins - 1)


def calibration_table(predictions, bins):
    """One row per bin: how many predictions fell in it, their mean confidence,
    and the share of them that were right. An empty bin has a count of 0."""
    if bins < 1:
        raise ValueError("bins must be at least 1")
    counts = [0] * bins
    confidence_sums = [0.0] * bins
    right_counts = [0] * bins
    for confidence, right in predictions:
        index = bin_index(confidence, bins)
        counts[index] += 1
        confidence_sums[index] += confidence
        right_counts[index] += right                # True adds 1, False adds 0
    table = []
    for index in range(bins):
        row = {"count": counts[index], "confidence": None, "accuracy": None}
        if counts[index] > 0:
            row["confidence"] = confidence_sums[index] / counts[index]
            row["accuracy"] = right_counts[index] / counts[index]
        table.append(row)
    return table


def expected_calibration_error(predictions, bins):
    """The gap between mean confidence and accuracy in each bin, added up with
    each bin weighted by its share of the predictions."""
    if not predictions:
        raise ValueError("no predictions")
    error = 0.0
    for row in calibration_table(predictions, bins):
        if row["count"] > 0:
            share = row["count"] / len(predictions)
            error += share * abs(row["confidence"] - row["accuracy"])
    return error


def equal_count_ece(predictions, bins):
    """Your change goes here: the calibration error over `bins` groups that
    each hold the same number of predictions, taken in order of confidence."""
    return expected_calibration_error(predictions, bins)


if __name__ == "__main__":
    value = equal_count_ece(PREDICTIONS, 4)
    if abs(value - 0.46 / 3) > 1e-9:
        print(f"NOT OK: with 4 bins of 3 predictions expected 0.153; got {value:.3f}")
        print("Sort by confidence, cut into groups of equal size, and weight each group's gap by its share.")
        sys.exit(1)
    try:
        equal_count_ece(PREDICTIONS, 5)
    except ValueError:
        pass
    else:
        print("NOT OK: 12 predictions do not split into 5 equal bins, so that call has to raise ValueError")
        sys.exit(1)

    print("the same 12 predictions, binned two ways")
    print(f"{'bins':<6}{'equal count':<20}{'equal width'}")
    for bins in [1, 2, 3, 4, 6, 12]:
        by_count = equal_count_ece(PREDICTIONS, bins)
        by_width = expected_calibration_error(PREDICTIONS, bins)
        each = f"({len(PREDICTIONS) // bins} in each)"
        print(f"{bins:<6}{by_count:.3f} {each:<14}{by_width:.3f}")

    assert equal_count_ece(PREDICTIONS, 1) < 1e-9, "one bin is the check that shipped, however it is cut"
    print("\nOK")
