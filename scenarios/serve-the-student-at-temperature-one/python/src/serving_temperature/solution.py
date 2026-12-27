"""Serve the student at a temperature of one.

Orbit distilled a small model that sorts support tickets from a large one.
The small one, the student, answers alone when it is at least 0.90 sure of
its label, and asks the large one otherwise. During distillation the
scores are divided by a temperature of 4 before the softmax, which
flattens the shares so that the student can learn from a softened teacher.
The serving code used the same function, temperature and all. The labels
were the same as before, so accuracy showed nothing. But no ticket was
ever 0.90 sure, every ticket went to the large model, and the bill did not
fall.

The rule: the temperature belongs to training. At serving the scores of
the student go through a plain softmax, at a temperature of one. So the
softmax takes its temperature as an argument that is one unless training
says otherwise. And the share of tickets that pass the threshold is
watched, because the labels do not change when the temperature is wrong.

Run alone: python solution.py
"""
import math

TRAINED_AT = 4.0     # the temperature of the distillation that made this student
LEAST = 0.90         # the student answers alone when it is at least this sure
LABELS = ("billing", "access", "bug")

# The scores of the student for six tickets: one score for each label.
SCORES = {
    "t1": [3.6, -2.0, -1.6],
    "t2": [-1.3, 2.4, -1.1],
    "t3": [-2.6, 2.5, 0.0],
    "t4": [-4.0, 1.1, 2.9],
    "t5": [1.8, 1.4, -3.2],
    "t6": [-2.2, 1.0, 1.2],
}


def softmax(scores, temperature=1.0):
    """Scores to shares that add up to one. A temperature above one
    flattens the shares: that is for training."""
    top = max(scores)
    weights = []
    for score in scores:
        weights.append(math.exp((score - top) / temperature))
    total = sum(weights)
    shares = []
    for weight in weights:
        shares.append(weight / total)
    return shares


def as_shipped(scores):
    """What shipped: the softmax of the training code, at its temperature."""
    return softmax(scores, TRAINED_AT)


def by_the_rule(scores):
    """The rule: at serving a plain softmax. Its temperature is one."""
    return softmax(scores)


def answer(shares, least):
    """The label of the student, how sure it is, and whether it answers
    alone: True when it is at least as sure as the threshold asks."""
    best = shares.index(max(shares))
    return LABELS[best], shares[best], shares[best] >= least


def said(alone):
    """In words: the student answers alone, or it asks the large model."""
    if alone:
        return "alone"
    return "asks"


if __name__ == "__main__":
    print(f"{len(SCORES)} tickets, a student trained at a temperature of {TRAINED_AT:.0f}, "
          f"and a threshold of {LEAST:.2f}")
    print()
    print("  ticket  label    as shipped   with the rule")
    alone_shipped, alone_ruled, same, highest = 0, 0, 0, 0.0
    for ticket, scores in SCORES.items():
        label, sure, alone = answer(as_shipped(scores), LEAST)
        label_ruled, sure_ruled, alone_now = answer(by_the_rule(scores), LEAST)
        print(f"  {ticket:<6}  {label:<7}  {sure:.2f}  {said(alone):<5}  "
              f"{sure_ruled:.2f}  {said(alone_now)}")
        alone_shipped += alone              # True counts as one, and False as nothing
        alone_ruled += alone_now
        same += label == label_ruled
        highest = max(highest, sure)

    print()
    print(f"as shipped: {alone_shipped} of {len(SCORES)} tickets are answered alone; "
          f"the highest confidence is {highest:.2f}")
    print(f"with the rule: {alone_ruled} of {len(SCORES)} tickets are answered alone")
    print(f"the label is the same for {same} of {len(SCORES)}: only how sure the student is "
          f"has changed")

    first = SCORES["t1"]
    assert abs(sum(as_shipped(first)) - 1) < 1e-9, "the shares add up to one"
    assert softmax(first) == softmax(first, 1.0), "a plain softmax has a temperature of one"
    assert alone_shipped == 0 and highest < LEAST, "as shipped no ticket reaches the threshold"
    assert alone_ruled == 3, "with the rule three tickets are answered alone"
    assert same == len(SCORES), "the temperature never changes the label"
    assert softmax([1000.0, 0.0]) == [1.0, 0.0], "large scores do not overflow"
    print("OK")
