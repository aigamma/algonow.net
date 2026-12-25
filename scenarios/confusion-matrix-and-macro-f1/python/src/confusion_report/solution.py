"""Worked example: read a classifier's errors with a confusion matrix and macro F1.

Orbit routes each support ticket to a queue with a small classifier. Its
evaluation report said 85 percent accuracy and it shipped. The on-call team
then found outage tickets waiting in the billing queue: accuracy counts every
ticket the same, most tickets are billing, and the rare class that pages
people was mostly wrong. This file counts every (gold, predicted) pair in a
confusion matrix, reads precision, recall, and F1 for each class from it, and
averages F1 over the classes so that a rare class weighs as much as a common
one. It scores the router, and a router that answers billing to everything.

Input: twenty tickets as two lists of labels, inline. Output: the matrix, a
row per class, and accuracy beside macro F1 for both routers.
Run alone: python solution.py
"""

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


def summarize(matrix, labels):
    """Return (accuracy, macro F1): the share of tickets right, and the plain
    average of the per-class F1 scores."""
    correct = 0
    total = 0
    for label in labels:
        correct += matrix[label][label]
        total += sum(matrix[label].values())
    scores = per_class(matrix, labels)
    f1_sum = 0.0
    for label in labels:
        f1_sum += scores[label]["f1"]
    return ratio(correct, total), f1_sum / len(labels)


if __name__ == "__main__":
    matrix = confusion_matrix(GOLD, ROUTER, LABELS)
    print(f"{len(GOLD)} tickets; rows are the gold label, columns the router's answer")
    line = f"{'':<9}"
    for column in LABELS:
        line += f"{column:>9}"                       # build one line of text piece by piece
    print(line)
    for row in LABELS:
        line = f"{row:<9}"
        for column in LABELS:
            line += f"{matrix[row][column]:>9}"
        print(line)

    scores = per_class(matrix, LABELS)
    print(f"\n{'class':<9}{'precision':>10}{'recall':>8}{'f1':>7}{'support':>9}")
    for label in LABELS:
        s = scores[label]
        print(f"{label:<9}{s['precision']:>10.2f}{s['recall']:>8.2f}{s['f1']:>7.2f}{s['support']:>9}")

    accuracy, macro_f1 = summarize(matrix, LABELS)
    print(f"\nrouter:          accuracy {accuracy:.2f}, macro F1 {macro_f1:.2f}")

    always_billing = ["billing"] * len(GOLD)         # a router that never thinks
    baseline = confusion_matrix(GOLD, always_billing, LABELS)
    base_accuracy, base_macro_f1 = summarize(baseline, LABELS)
    print(f"always billing:  accuracy {base_accuracy:.2f}, macro F1 {base_macro_f1:.2f}")

    try:
        confusion_matrix(GOLD, ROUTER[:19], LABELS)
    except ValueError as error:
        print(f"\nrejected: {error}")
    try:
        confusion_matrix(["outage"], ["outtage"], LABELS)
    except ValueError as error:
        print(f"rejected: {error}")

    assert matrix["outage"] == {"billing": 3, "outage": 1, "account": 0}, "three of four outage tickets went to billing"
    assert scores["outage"]["recall"] == 0.25 and scores["outage"]["precision"] == 1.0
    assert accuracy == 0.85 and base_accuracy == 0.70
    assert macro_f1 - base_macro_f1 > 0.45, "macro F1 separates the router from a router that never thinks"
    print("\nOK")
