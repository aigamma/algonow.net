"""Answer to the practice variation: summarize returns the support-weighted
average of the per-class F1 scores in place of the plain (macro) average.
Everything outside the marked region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
import sys

LABELS = ["billing", "outage", "account"]

GOLD = ["billing", "outage", "billing", "billing", "account", "billing", "outage", "billing", "billing", "billing",
        "outage", "billing", "billing", "account", "billing", "billing", "outage", "billing", "billing", "billing"]

ROUTER = ["billing", "billing", "billing", "billing", "account", "billing", "outage", "billing", "billing", "billing",
          "billing", "billing", "billing", "account", "billing", "billing", "billing", "billing", "billing", "billing"]


def confusion_matrix(gold, predicted, labels):
    """Count each (gold, predicted) pair: matrix[gold label][predicted label]."""
    matrix = {}
    for row in labels:
        matrix[row] = {}
        for column in labels:
            matrix[row][column] = 0              # every cell starts at zero, so none is ever missing
    for truth, guess in zip(gold, predicted, strict=True):
        if truth not in matrix or guess not in matrix:
            raise ValueError(f"unknown label in pair ({truth!r}, {guess!r})")
        matrix[truth][guess] += 1
    return matrix


def ratio(numerator, denominator):
    """A share, or 0.0 when there is nothing to take a share of."""
    if denominator == 0:
        return 0.0
    return numerator / denominator


def per_class(matrix, labels):
    """Precision, recall, F1, and support for each label, in a dictionary."""
    scores = {}
    for label in labels:
        correct = matrix[label][label]
        support = sum(matrix[label].values())    # the row: every ticket whose gold label is this one
        claimed = 0
        for row in labels:
            claimed += matrix[row][label]        # the column: every ticket predicted as this one
        precision = ratio(correct, claimed)
        recall = ratio(correct, support)
        f1 = ratio(2 * precision * recall, precision + recall)
        scores[label] = {"precision": precision, "recall": recall, "f1": f1, "support": support}
    return scores


# --- answer begins ---
def summarize(matrix, labels):
    """Return (accuracy, weighted F1): the share of tickets right, and the
    average of the per-class F1 scores with each class counted in proportion
    to its support."""
    correct = 0
    total = 0
    for label in labels:
        correct += matrix[label][label]
        total += sum(matrix[label].values())
    scores = per_class(matrix, labels)
    f1_sum = 0.0
    for label in labels:
        f1_sum += scores[label]["f1"] * scores[label]["support"]   # a common class counts more
    return ratio(correct, total), ratio(f1_sum, total)
# --- answer ends ---


if __name__ == "__main__":
    matrix = confusion_matrix(GOLD, ROUTER, LABELS)
    accuracy, weighted_f1 = summarize(matrix, LABELS)
    if round(weighted_f1, 4) != 0.8123:
        print(f"NOT OK: expected a weighted F1 of 0.8123 for the router; got {weighted_f1:.4f}")
        print("Weight each class's F1 by its support and divide by the number of tickets.")
        sys.exit(1)
    scores = per_class(matrix, LABELS)
    print(f"{'class':<9}{'f1':>6}{'support':>9}{'f1 x support':>14}")
    for label in LABELS:
        s = scores[label]
        print(f"{label:<9}{s['f1']:>6.2f}{s['support']:>9}{s['f1'] * s['support']:>14.2f}")

    print(f"\nrouter:          accuracy {accuracy:.2f}, weighted F1 {weighted_f1:.2f}")
    always_billing = ["billing"] * len(GOLD)         # a router that never thinks
    baseline = confusion_matrix(GOLD, always_billing, LABELS)
    base_accuracy, base_weighted_f1 = summarize(baseline, LABELS)
    print(f"always billing:  accuracy {base_accuracy:.2f}, weighted F1 {base_weighted_f1:.2f}")
    print("weighted F1 follows accuracy: the outage class is hidden again")

    try:
        confusion_matrix(GOLD, ROUTER[:19], LABELS)
    except ValueError as error:
        print(f"\nrejected: {error}")
    try:
        confusion_matrix(["outage"], ["outtage"], LABELS)
    except ValueError as error:
        print(f"rejected: {error}")

    print("\nOK")
