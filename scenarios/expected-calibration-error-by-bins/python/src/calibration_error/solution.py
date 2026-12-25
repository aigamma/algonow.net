"""Worked example: measure calibration bin by bin, not with two averages.

Orbit's ticket router reports a confidence with every prediction, and an
automation rule closes tickets that were routed with high confidence. A model
is calibrated when its confidence can be read as a probability: of the
predictions made with a confidence near 0.8, about 8 in 10 are right. The
check that shipped compared two averages, the mean confidence and the
accuracy, found them equal, and declared the router calibrated. This file
sorts the same predictions into bins and compares the two inside each bin.

Input: twelve predictions, each a confidence and whether it was right, inline.
Output: a row per bin, then the calibration error with five bins and with one.
Run alone: python solution.py
"""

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


if __name__ == "__main__":
    print(f"{len(PREDICTIONS)} predictions, each a confidence and whether it was right")
    print(f"\n{'bin':<5}{'range':<12}{'count':>5}{'confidence':>12}{'accuracy':>10}{'gap':>7}")
    table = calibration_table(PREDICTIONS, BINS)
    for index, row in enumerate(table):
        line = f"{index + 1:<5}{index / BINS:.1f} to {(index + 1) / BINS:.1f}  {row['count']:>5}"
        if row["count"] > 0:
            gap = abs(row["confidence"] - row["accuracy"])
            line += f"{row['confidence']:>12.3f}{row['accuracy']:>10.3f}{gap:>7.3f}"
        print(line)

    error = expected_calibration_error(PREDICTIONS, BINS)
    shipped = expected_calibration_error(PREDICTIONS, 1)
    everything = calibration_table(PREDICTIONS, 1)[0]
    print(f"\nexpected calibration error with {BINS} bins: {error:.3f}")
    print(f"with 1 bin, which is the check that shipped: {shipped:.3f}")
    print(f"  (mean confidence {everything['confidence']:.3f}, accuracy {everything['accuracy']:.3f})")

    try:
        bin_index(1.2, BINS)
    except ValueError as problem:
        print(f"\nrejected: {problem}")
    try:
        expected_calibration_error([], BINS)
    except ValueError as problem:
        print(f"rejected: {problem}")

    assert abs(error - 0.25) < 1e-9 and shipped < 1e-9, "the gaps cancel in the average and not in the bins"
    assert table[4]["count"] == 4 and table[4]["accuracy"] == 0.5, "the most confident bin is right half the time"
    print("\nOK")
