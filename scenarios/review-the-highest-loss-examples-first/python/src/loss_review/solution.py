"""Worked example: review the examples with the highest loss first.

Orbit is about to fine tune a model on labeled messages. Some labels
are wrong, and there is time to review only a few examples. What
shipped reviewed the first rows of the file, found one wrong label, and
went ahead with the others still in the set. This file asks the last
checkpoint, which has not seen these examples, how probable it finds
each label, and reviews the examples where it is most surprised.

Input: twelve examples, each with its label and the probability that
the checkpoint gives each class, inline; and the numbers of the
examples whose label a full review later found to be wrong.
Output: the loss of each example, and the examples that each way
reviews, with the wrong labels it finds.
Run alone: python solution.py
"""
import math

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
WRONG = {2, 7, 10}      # the examples whose label a full review later found to be wrong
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


def first_in_file(examples, budget):
    """What shipped: the numbers of the first examples in the file."""
    return list(range(1, min(budget, len(examples)) + 1))


def highest_loss(examples, budget):
    """The numbers of the examples with the highest loss, highest first."""
    numbers = []
    for score, number in ranked(examples)[:budget]:
        numbers.append(number)
    return numbers


def found(numbers, wrong):
    """How many of these examples have a wrong label."""
    count = 0
    for number in numbers:
        if number in wrong:
            count += 1
    return count


def told(numbers):
    """Some numbers in words, for the output: "7 2 10 5"."""
    words = []
    for number in numbers:
        words.append(str(number))
    return " ".join(words)


if __name__ == "__main__":
    print(f"{len(EXAMPLES)} examples, and time to review {BUDGET} of them")

    print(f"\n{'example':<9}{'label':<9}{'the model gives it':<20}loss")
    for number, (label, probabilities) in enumerate(EXAMPLES, start=1):
        note = "   a wrong label, as a full review found later" if number in WRONG else ""
        print(f"{number:<9}{label:<9}{probabilities[label]:<20.2f}{loss(label, probabilities):.3f}{note}")

    shipped = first_in_file(EXAMPLES, BUDGET)
    by_loss = highest_loss(EXAMPLES, BUDGET)
    print(f"\nas shipped, the first {BUDGET} in the file: examples {told(shipped)},",
          f"with {found(shipped, WRONG)} of the {len(WRONG)} wrong labels")
    print(f"by loss, the highest {BUDGET}: examples {told(by_loss)},",
          f"with {found(by_loss, WRONG)} of the {len(WRONG)} wrong labels")

    assert by_loss == [7, 2, 10, 5], "where the model is most surprised by the label"
    assert found(shipped, WRONG) == 1 and found(by_loss, WRONG) == 3, "the same time to review, and all three wrong labels"
    assert 5 not in WRONG, "a high loss is a place to look, and not a verdict: the label of example 5 is right"
    assert loss("bug", {"bug": 1.0}) == 0 and loss("bug", {"bug": 0.0}) > 20, "sure of the label, and sure against it"
    print("\nOK")
