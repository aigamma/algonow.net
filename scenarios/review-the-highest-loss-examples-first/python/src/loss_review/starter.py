"""Practice: change one behavior of the worked example.

The review list tells a reviewer where to look, but not what the model
would have said. In this file the list has one more column for that.
As the file is written, suggested gives a question mark for every
example. Change it so that it returns the class that the model gives
the highest probability, and that probability. Of several classes with
the highest probability, it returns the first one in the dictionary.

Hint: max takes a key, like sort. With a dictionary as its first
argument, max goes through the names of the classes.

Expected: for example 7 the model says account, at 0.88, and for
example 5 it says bug, at only 0.55.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import math
import sys

# (the label in the file, the probability that the checkpoint gives each class)
EXAMPLES = [
    ("bug", {"bug": 0.86, "billing": 0.08, "account": 0.06}),
    ("billing", {"bug": 0.91, "billing": 0.05, "account": 0.04}),
    ("account", {"bug": 0.10, "billing": 0.12, "account": 0.78}),
    ("billing", {"bug": 0.04, "billing": 0.93, "account": 0.03}),
    ("account", {"bug": 0.55, "billing": 0.15, "account": 0.30}),
    ("bug", {"bug": 0.72, "billing": 0.18, "account": 0.10}),
    ("bug", {"bug": 0.03, "billing": 0.09, "account": 0.88}),
    ("billing", {"bug": 0.07, "billing": 0.81, "account": 0.12}),
    ("account", {"bug": 0.05, "billing": 0.06, "account": 0.89}),
    ("account", {"bug": 0.12, "billing": 0.80, "account": 0.08}),
    ("bug", {"bug": 0.64, "billing": 0.21, "account": 0.15}),
    ("billing", {"bug": 0.20, "billing": 0.58, "account": 0.22}),
]
BUDGET = 4              # the number of examples that there is time to review
FLOOR = 1e-9            # a probability of 0 has no logarithm


def loss(label, probabilities):
    """How surprised the model is by this label: minus the logarithm of
    the probability that it gives the label. 0 when the model is sure
    of the label, and large when it is sure of another class."""
    return -math.log(max(probabilities[label], FLOOR))


def ranked(examples):
    """Every example as (its loss, its number), from the highest loss to
    the lowest. The numbers start at 1, and of equal losses the earlier
    example comes first."""
    scored = []
    for number, (label, probabilities) in enumerate(examples, start=1):
        scored.append((loss(label, probabilities), number))
    scored.sort(key=lambda pair: (-pair[0], pair[1]))
    return scored


def suggested(probabilities):
    """Your change goes here. As shipped the list shows a question mark."""
    return "?", 0.0


if __name__ == "__main__":
    got = suggested({"bug": 0.7, "billing": 0.1, "account": 0.2})
    if got != ("bug", 0.7):
        print(f"NOT OK: of bug at 0.7, billing at 0.1, and account at 0.2 the model says bug, at 0.7; got {got!r}")
        sys.exit(1)
    got = suggested({"bug": 0.1, "billing": 0.7, "account": 0.2})
    if got != ("billing", 0.7):
        print(f"NOT OK: the highest probability decides, and not the name: billing, at 0.7; got {got!r}")
        sys.exit(1)
    got = suggested({"bug": 0.4, "billing": 0.4, "account": 0.2})
    if got != ("bug", 0.4):
        print(f"NOT OK: of two classes at 0.4 the first one is taken, bug; got {got!r}")
        sys.exit(1)

    print(f"the {BUDGET} examples with the highest loss, and what the model says")
    print(f"\n{'example':<9}{'label':<9}{'loss':<7}the model says")
    for score, number in ranked(EXAMPLES)[:BUDGET]:
        label, probabilities = EXAMPLES[number - 1]
        name, probability = suggested(probabilities)
        print(f"{number:<9}{label:<9}{score:<7.3f}{name}, at {probability:.2f}")
    print("\nOK")
