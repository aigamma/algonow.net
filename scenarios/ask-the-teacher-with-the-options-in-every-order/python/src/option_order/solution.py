"""Ask the teacher with the options in every order.

Orbit distills a ticket classifier from a large teacher model. Every
ticket goes to the teacher with the same four labels to choose from,
always in the same order, and the teacher's shares for the four options
become the soft label that the student learns from. A model that picks
from a list can lean to a place in the list, and this teacher leaned a
little to whatever it read first. Billing always stood first, so billing
got more than its share on every ticket: for 3 of 8 tickets it became the
teacher's top label, though the ticket was about something else.

The rule: the teacher is asked once for every rotation of the options,
so that each label stands at each place once. Every share goes back to
the label that stood at its place, and the shares of a label are
averaged. What a place adds, every label then gets once.

Run alone: python solution.py
"""
import math

LABELS = ["billing", "access", "bug", "other"]
FIRST = 0.8       # what this stand-in teacher adds to the score of the option it reads first

# Tickets: a name, the gold label, and how much the teacher leans to each
# label when no place is favored, in the order of LABELS.
TICKETS = [
    ("t1", "billing", [1.7, 0.2, 0.5, 0.1]),
    ("t2", "access", [0.9, 1.4, 0.2, 0.3]),
    ("t3", "bug", [0.3, 0.4, 1.9, 0.2]),
    ("t4", "other", [0.8, 0.1, 0.3, 1.3]),
    ("t5", "access", [0.1, 1.8, 0.6, 0.4]),
    ("t6", "bug", [1.0, 0.2, 1.6, 0.5]),
    ("t7", "billing", [1.3, 0.9, 0.1, 0.4]),
    ("t8", "other", [0.2, 0.5, 0.4, 1.7]),
]


def softmax(scores):
    """Scores into shares that add up to 1."""
    highest = max(scores)
    exps = []
    for score in scores:
        exps.append(math.exp(score - highest))
    shares = []
    for value in exps:
        shares.append(value / sum(exps))
    return shares


def teacher(leans, order):
    """A stand-in for the teacher model. It is shown the labels in the
    given order and answers with a share for each place: the first
    option, the second, and so on. It leans to each label as given, and it
    adds a little to whatever stands first."""
    scores = []
    for place, label in enumerate(order):
        score = leans[LABELS.index(label)]
        if place == 0:
            score += FIRST
        scores.append(score)
    return softmax(scores)


def as_shipped(leans):
    """What shipped: one ask, with the labels always in the same order."""
    shares = {}
    for label, share in zip(LABELS, teacher(leans, LABELS)):
        shares[label] = share
    return shares


def by_the_rule(leans):
    """The rule: one ask for every rotation of the labels, so that each
    label stands at each place once. Every share goes back to the label
    that stood at its place, and the shares of a label are averaged."""
    totals = {}
    for label in LABELS:
        totals[label] = 0.0
    for shift in range(len(LABELS)):
        order = LABELS[shift:] + LABELS[:shift]
        for label, share in zip(order, teacher(leans, order)):
            totals[label] += share
    shares = {}
    for label in LABELS:
        shares[label] = totals[label] / len(LABELS)
    return shares


def top(shares):
    """The label with the largest share."""
    best = LABELS[0]
    for label in LABELS:
        if shares[label] > shares[best]:
            best = label
    return best


if __name__ == "__main__":
    print("ticket  gold      as shipped       with the rule")
    right = {"as shipped": 0, "the rule": 0}
    first = {"as shipped": 0.0, "the rule": 0.0}
    for name, gold, leans in TICKETS:
        shipped, ruled = as_shipped(leans), by_the_rule(leans)
        for way, shares in (("as shipped", shipped), ("the rule", ruled)):
            first[way] += shares[LABELS[0]]
            if top(shares) == gold:
                right[way] += 1
        print(f"{name:<7} {gold:<9} {top(shipped):<8} {shipped[top(shipped)]:.2f}    "
              f"{top(ruled):<8} {ruled[top(ruled)]:.2f}")
    print()
    for way in ("as shipped", "the rule"):
        print(f"{way}: the top label is the gold label for {right[way]} of {len(TICKETS)} "
              f"tickets; {LABELS[0]} gets {first[way] / len(TICKETS):.2f} of all shares")
    print(f"asks for a ticket: 1 as shipped, {len(LABELS)} with the rule")

    assert right == {"as shipped": 5, "the rule": 8}, "the tickets that each way gets right"
    assert top(as_shipped(TICKETS[1][2])) == "billing", "as shipped t2 goes to the first option"
    assert top(by_the_rule(TICKETS[1][2])) == "access", "with the rule t2 goes to its own label"
    assert abs(sum(by_the_rule(TICKETS[1][2]).values()) - 1) < 1e-9, "the shares add up to 1"
    assert first["as shipped"] > first["the rule"] + 0.8, "the first option had more than its share"
    equal = by_the_rule([0.5, 0.5, 0.5, 0.5])
    assert max(equal.values()) - min(equal.values()) < 1e-9, "no lean: four equal shares"
    print("OK")
