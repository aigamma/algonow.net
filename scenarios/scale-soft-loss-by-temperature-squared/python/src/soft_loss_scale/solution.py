"""Worked example: scale the soft loss by temperature squared.

Orbit distills a large intent classifier into a small one. The loss has two
terms: the usual loss against the label, and a soft loss that pulls the
student toward the teacher's whole distribution, softened by a temperature.
The training code weighted them half and half and raised the temperature to
4, and the student stopped learning from the teacher: a softened distribution
gives a flatter loss, so the labels did nearly all the work. This file
measures how hard each term pulls on the student, and restores the balance by
multiplying the soft loss by the temperature squared.

Input: the logits of the teacher and of the student for one ticket, its
label, and the weight alpha, inline.
Output: for three temperatures, the pull of each term and the teacher's
share of it, as shipped and with the factor.
Run alone: python solution.py
"""
import math

CLASSES = ["billing", "bug", "access", "other"]
TEACHER = [4.0, 2.5, 0.5, -1.0]         # the teacher's logits for one ticket
STUDENT = [1.0, 1.8, 0.2, -0.5]         # the student's logits for the same ticket
LABEL = 0                               # the right class: billing
ALPHA = 0.5                             # the weight of the label term; the teacher gets the rest
TEMPERATURES = [1, 2, 4]


def softmax(logits, temperature=1.0):
    """Probabilities from logits. A temperature above 1 flattens them."""
    top = max(logits)                   # subtracting the largest keeps exp from overflowing
    weights = []
    for value in logits:
        weights.append(math.exp((value - top) / temperature))
    total = sum(weights)
    probabilities = []
    for weight in weights:
        probabilities.append(weight / total)
    return probabilities


def hard_loss(student, label):
    """The loss against the label: small when the right class gets a high
    probability."""
    return -math.log(softmax(student)[label])


def soft_loss(student, teacher, temperature):
    """How far the student's distribution is from the teacher's, with both
    softened by the same temperature (the KL divergence)."""
    total = 0.0
    for p, q in zip(softmax(teacher, temperature), softmax(student, temperature)):
        total += p * math.log(p / q)
    return total


def slopes(loss, logits, step=1e-6):
    """The slope of `loss` along each logit, measured: nudge one logit a
    little up and a little down, and divide the change by the distance."""
    measured = []
    for index in range(len(logits)):
        up = list(logits)
        up[index] += step
        down = list(logits)
        down[index] -= step
        measured.append((loss(up) - loss(down)) / (2 * step))
    return measured


def pull(loss, logits):
    """One number for how hard a loss pulls on the logits: the sizes of its
    slopes, added up."""
    total = 0.0
    for slope in slopes(loss, logits):
        total += abs(slope)
    return total


def pulls(student, teacher, label, temperature, alpha, scale):
    """The pull of the label term and the pull of the teacher term, when the
    soft loss is multiplied by `scale`."""
    from_label = alpha * pull(lambda logits: hard_loss(logits, label), student)
    from_teacher = (1 - alpha) * scale * pull(lambda logits: soft_loss(logits, teacher, temperature), student)
    return from_label, from_teacher


def show(title, squared):
    """Print one table: a row for each temperature, with the soft loss as it
    enters the total, both pulls, and the teacher's share."""
    print(title)
    print("    T   soft loss   pull of the label   pull of the teacher   teacher's share")
    shares = []
    for temperature in TEMPERATURES:
        scale = temperature * temperature if squared else 1
        from_label, from_teacher = pulls(STUDENT, TEACHER, LABEL, temperature, ALPHA, scale)
        share = from_teacher / (from_label + from_teacher)
        soft = scale * soft_loss(STUDENT, TEACHER, temperature)
        print(f"    {temperature}   {soft:>9.4f}   {from_label:>17.4f}   {from_teacher:>19.4f}   {share:>15.1%}")
        shares.append(share)
    return shares


def describe(name, logits):
    """One line with the probability of every class."""
    parts = []
    for label, probability in zip(CLASSES, softmax(logits)):
        parts.append(f"{label} {probability:.1%}")
    return f"{name}: {', '.join(parts)}"


if __name__ == "__main__":
    print(f"one ticket, {len(CLASSES)} classes; the label is {CLASSES[LABEL]}; alpha {ALPHA}")
    print(describe("teacher", TEACHER))
    print(describe("student", STUDENT))
    print()
    shipped = show(f"what shipped: {ALPHA} * hard + {1 - ALPHA} * soft", False)
    print()
    scaled = show(f"with the factor: {ALPHA} * hard + {1 - ALPHA} * T * T * soft", True)

    assert shipped[0] == scaled[0], "at temperature 1 the factor is 1"
    assert shipped[2] < 0.05, "what shipped: at temperature 4 the teacher supplies under 5% of the pull"
    assert max(scaled) - min(scaled) < 0.05, "with the factor the teacher's share hardly moves"
    assert soft_loss(TEACHER, TEACHER, 4) == 0.0, "a student that equals its teacher has no soft loss"
    print("\nOK")
