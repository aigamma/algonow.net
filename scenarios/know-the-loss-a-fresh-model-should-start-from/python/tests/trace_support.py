"""The trace that the animation must replay, derived from the lesson files:
the chance that the fresh model gives to the right class of every example
of the batch, the loss of each, the sum that shipped and the mean, the
loss of a model that knows nothing, the two verdicts, and what both
versions of the practice variation expect."""
from first_loss import practice_answer, starter
from first_loss.solution import BATCH, CLASSES, TOLERANCE, chances, knows_nothing, loss, loss_as_shipped, loss_of, verdict


def kept(value):
    """A number with six places: the powers and logarithms of two languages may differ in the last place."""
    return round(value, 6)


def derive_trace():
    rows = []
    for scores, label in BATCH:
        rows.append({"scores": list(scores), "label": label, "chance": kept(chances(scores)[label]), "loss": kept(loss(scores, label))})
    shipped, mean, expected = loss_as_shipped(BATCH), loss_of(BATCH), knows_nothing(CLASSES)

    def practice(module):
        first, wanted = module.loss_of(module.BATCH), module.expected_loss(module.SHARES)
        return {"first": kept(first), "expected": kept(wanted), "verdict": module.verdict(first, wanted, module.TOLERANCE)}

    return {"classes": CLASSES, "tolerance": TOLERANCE, "rows": rows, "expected": kept(expected),
            "shipped": {"first": kept(shipped), "times": kept(shipped / expected), "verdict": verdict(shipped, CLASSES, TOLERANCE)},
            "rule": {"first": kept(mean), "times": kept(mean / expected), "verdict": verdict(mean, CLASSES, TOLERANCE)},
            "practice": {"shares": list(starter.SHARES), "shipped": practice(starter), "answer": practice(practice_answer)}}
