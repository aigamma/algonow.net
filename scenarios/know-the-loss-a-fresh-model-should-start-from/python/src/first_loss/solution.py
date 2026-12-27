"""Know the loss a fresh model should start from.

Orbit fine-tunes a model to sort tickets into three classes, with a last
layer that is new. The first loss that the run logged was 6.7, and the
run went on: nobody knew what a first loss should be. A model that knows
nothing gives every class the same chance, and its loss is the logarithm
of the number of classes: 1.1 for three. A first loss of six times that
says that something is wrong before the first step. Here the loss of a
batch was the sum over its six examples and not their mean, so every
plain gradient step was six times too large.

The rule: before the run, work out the loss of a model that knows
nothing. Compute the loss of the fresh model on one batch, before any
step. If the two differ by more than a tenth, stop and find out why.

Run alone: python solution.py
"""
import math

CLASSES = 3
TOLERANCE = 0.1       # a tenth of the loss of a model that knows nothing

# what the fresh model gives for one batch: a score for each class, and
# the class that is right
BATCH = [
    ([0.02, -0.01, 0.00], 1),
    ([-0.03, 0.01, 0.02], 0),
    ([0.00, 0.03, -0.02], 2),
    ([0.01, -0.02, 0.01], 2),
    ([-0.01, 0.02, 0.00], 0),
    ([0.02, 0.00, -0.03], 1),
]


def chances(scores):
    """Scores to chances that add up to 1. The highest score is taken off
    first, so that no power is too large to hold."""
    top = max(scores)
    powers = []
    for score in scores:
        powers.append(math.exp(score - top))
    total = sum(powers)
    out = []
    for power in powers:
        out.append(power / total)
    return out


def loss(scores, label):
    """The loss of one example: minus the logarithm of the chance that
    the model gives to the class that is right."""
    return -math.log(chances(scores)[label])


def loss_as_shipped(batch):
    """What shipped: the loss of a batch is the sum over its examples."""
    total = 0.0
    for scores, label in batch:
        total += loss(scores, label)
    return total


def loss_of(batch):
    """The loss of a batch: the mean over its examples."""
    return loss_as_shipped(batch) / len(batch)


def knows_nothing(classes):
    """The loss of a model that gives every class the same chance."""
    return math.log(classes)


def verdict(first, classes, tolerance):
    """go when the first loss is within the tolerance of the loss of a
    model that knows nothing, over it or under it, and stop when not."""
    expected = knows_nothing(classes)
    if abs(first - expected) <= tolerance * expected:
        return "go"
    return "stop"


if __name__ == "__main__":
    expected = knows_nothing(CLASSES)
    print(f"{CLASSES} classes: a model that knows nothing has a loss of {expected:.3f}, "
          f"the logarithm of {CLASSES}")
    print()
    shipped = loss_as_shipped(BATCH)
    print("as shipped, the first loss was logged and the run went on")
    print(f"  first loss {shipped:.3f}")
    print(f"with the rule, the first loss is compared with {expected:.3f} before any step")
    print(f"  first loss {shipped:.3f} is {shipped / expected:.2f} times {expected:.3f}: "
          f"{verdict(shipped, CLASSES, TOLERANCE)}")
    print(f"  the batch has {len(BATCH)} examples: the loss was their sum, and not their mean")
    mean = loss_of(BATCH)
    print(f"  as a mean the first loss is {mean:.3f}: {verdict(mean, CLASSES, TOLERANCE)}")

    assert verdict(shipped, CLASSES, TOLERANCE) == "stop", "a sum over six examples is stopped"
    assert verdict(mean, CLASSES, TOLERANCE) == "go", "the mean is where a fresh model should be"
    assert abs(sum(chances([2.0, -1.0, 0.5])) - 1) < 1e-12, "chances add up to 1"
    assert loss([9.0, 0.0, 0.0], 0) < 0.001 < 8 < loss([9.0, 0.0, 0.0], 1), "sure, right or wrong"
    assert verdict(0.4, CLASSES, TOLERANCE) == "stop", "a first loss far under it is wrong too"
    assert abs(loss([0.0, 0.0, 0.0], 2) - expected) < 1e-12, "equal scores give the logarithm of 3"
    print("OK")
