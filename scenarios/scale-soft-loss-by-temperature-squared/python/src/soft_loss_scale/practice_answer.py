"""Answer to the practice variation: batch_soft_loss is the mean over the
examples of each example's soft loss, times the temperature squared.
Everything outside the marked region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
import math
import sys

TEACHER = [4.0, 2.5, 0.5, -1.0]         # the teacher's logits for one ticket
STUDENT = [1.0, 1.8, 0.2, -0.5]         # the student's logits for the same ticket
# Two more tickets, to make a batch of three.
TEACHERS = [TEACHER, [0.5, 3.5, 1.0, -0.5], [1.0, 0.0, 3.0, 2.0]]
STUDENTS = [STUDENT, [0.8, 2.9, 0.4, 0.1], [2.2, 0.3, 0.9, 1.1]]
TEMPERATURE = 4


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


def soft_loss(student, teacher, temperature):
    """How far the student's distribution is from the teacher's, with both
    softened by the same temperature (the KL divergence)."""
    total = 0.0
    for p, q in zip(softmax(teacher, temperature), softmax(student, temperature)):
        total += p * math.log(p / q)
    return total


# --- answer begins ---
def batch_soft_loss(students, teachers, temperature):
    """The soft loss of a batch: the mean over its examples of each example's
    soft loss, times the temperature squared."""
    total = 0.0
    for student, teacher in zip(students, teachers):
        total += soft_loss(student, teacher, temperature)
    return temperature * temperature * total / len(students)
# --- answer ends ---


if __name__ == "__main__":
    factor = TEMPERATURE * TEMPERATURE
    alone = factor * soft_loss(STUDENT, TEACHER, TEMPERATURE)
    one = batch_soft_loss([STUDENT], [TEACHER], TEMPERATURE)
    if not math.isclose(one, alone):
        print(f"NOT OK: a batch of one ticket costs what that ticket costs, {alone:.4f}; got {one:.4f}")
        print("Divide by the number of examples, len(students), not by the number of entries.")
        sys.exit(1)
    each = []
    for student, teacher in zip(STUDENTS, TEACHERS):
        each.append(factor * soft_loss(student, teacher, TEMPERATURE))
    mean = sum(each) / len(each)
    batch = batch_soft_loss(STUDENTS, TEACHERS, TEMPERATURE)
    if not math.isclose(batch, mean):
        print(f"NOT OK: the batch of {len(STUDENTS)} tickets costs the mean of its tickets, {mean:.4f}; got {batch:.4f}")
        sys.exit(1)

    classes = len(STUDENT)
    print(f"temperature {TEMPERATURE}, a batch of {len(STUDENTS)} tickets with {classes} classes each")
    for number, cost in enumerate(each, start=1):
        print(f"  ticket {number}: soft loss {cost / factor:.4f}, times {factor} is {cost:.4f}")
    print(f"the mean over the {len(STUDENTS)} tickets: {batch:.4f}")
    print(f"divided by all {len(STUDENTS) * classes} entries it would be {batch / classes:.4f}, {classes} times too small")
    print("\nOK")
