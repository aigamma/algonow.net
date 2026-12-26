"""Practice: change one behavior of the worked example.

The worked example merges probabilities. Many teachers hand over logits, the
numbers before the softmax. Adding logits up is not the same as adding
probabilities up. Write merge_logits: it returns one logit for each student
class, such that the softmax of the merged logits is exactly what merge
gives for the softmax of the teacher's logits.

Hint: a probability is the exponential of a logit, divided by a total that
is the same for every class. So add up math.exp(logit) for the intents of a
class, as merge adds up probabilities, and take math.log of each sum at the
end.

Expected: for the ticket in this file, billing 0.60, access 0.33, and bug
0.07, the same as from the probabilities.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import math
import sys

# The student class of every teacher intent.
CLASS_OF = {
    "refund": "billing", "invoice": "billing", "dispute": "billing",
    "password": "access", "sso": "access", "locked": "access",
    "crash": "bug", "slow": "bug", "data loss": "bug",
}
# The teacher's logits for one ticket, in the order of CLASS_OF.
LOGITS = [2.1, 2.0, 1.9, 2.4, -0.3, -1.0, 0.4, -0.3, -1.0]
# Another student, with two classes of unequal size.
TWO_CLASSES = {
    "refund": "money", "invoice": "money", "dispute": "money",
    "password": "other", "sso": "other", "locked": "other", "crash": "other", "slow": "other", "data loss": "other",
}


def merge(fine, class_of):
    """The student's probabilities: for each student class, the sum of the
    teacher's probabilities for the intents that belong to it."""
    if not math.isclose(sum(fine.values()), 1.0, abs_tol=1e-6):
        raise ValueError(f"the teacher's probabilities add up to {sum(fine.values()):.3f}, not to 1")
    merged = {}
    for label, share in fine.items():
        if label not in class_of:
            raise ValueError(f"the teacher label {label} has no student class")
        coarse = class_of[label]
        merged[coarse] = merged.get(coarse, 0.0) + share
    return merged


def show(shares):
    """Probabilities as text, with two decimals."""
    parts = []
    for name, share in shares.items():
        parts.append(f"{name} {share:.2f}")
    return ", ".join(parts)


def softmax(logits):
    """Probabilities from logits: the exponentials, scaled to add up to one."""
    total = 0.0
    for value in logits.values():
        total += math.exp(value)
    shares = {}
    for name, value in logits.items():
        shares[name] = math.exp(value) / total
    return shares


def add_up(logits, class_of):
    """A first try: the logits of a class, added up."""
    merged = {}
    for label, logit in logits.items():
        merged[class_of[label]] = merged.get(class_of[label], 0.0) + logit
    return merged


def merge_logits(logits, class_of):
    """Your change goes here. As shipped it adds the logits up, which is
    right for probabilities and wrong for logits."""
    return add_up(logits, class_of)


if __name__ == "__main__":
    logits = dict(zip(CLASS_OF, LOGITS))
    wanted = merge(softmax(logits), CLASS_OF)
    merged = merge_logits(logits, CLASS_OF)
    found = softmax(merged)
    for name in wanted:
        if not math.isclose(found.get(name, -1.0), wanted[name], abs_tol=1e-9):
            print(f"NOT OK: the student's probability for {name} should be {wanted[name]:.2f}; from the merged logits it is {found.get(name, -1.0):.2f}")
            print("Add up math.exp of the logits of a class, and take math.log of each sum.")
            sys.exit(1)
    wanted_two = merge(softmax(logits), TWO_CLASSES)
    found_two = softmax(merge_logits(logits, TWO_CLASSES))
    for name in wanted_two:
        if not math.isclose(found_two.get(name, -1.0), wanted_two[name], abs_tol=1e-9):
            print(f"NOT OK: with classes of 3 and 6 intents, {name} should be {wanted_two[name]:.2f}; from the merged logits it is {found_two.get(name, -1.0):.2f}")
            print("Take the logarithm of the sum, not of the mean: a class with more intents has more weight.")
            sys.exit(1)

    print("the teacher's logits for one ticket, merged for a student with three classes")
    print(f"  the student's logits:  {show(merged)}")
    print(f"  as probabilities:      {show(found)}")
    print(f"  adding the logits up:  {show(softmax(add_up(logits, CLASS_OF)))}")
    print(f"for a student with two classes of unequal size: {show(found_two)}")
    print("\nOK")
