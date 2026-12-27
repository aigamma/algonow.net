"""Answer to the practice variation: the mean share of each place, over
every ticket in every rotation of the labels. Everything outside the
marked region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
import math
import sys

LABELS = ["billing", "access", "bug", "other"]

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


def teacher(leans, order, first):
    """A stand-in for the teacher model: a share for each place of the
    given order. It adds `first` to the score of whatever stands first."""
    scores = []
    for place, label in enumerate(order):
        score = leans[LABELS.index(label)]
        if place == 0:
            score += first
        scores.append(score)
    return softmax(scores)


# --- answer begins ---
def place_shares(tickets, first):
    """The mean share of each place, first to last, when every ticket is
    asked in every rotation of the labels."""
    totals = [0.0] * len(LABELS)
    for name, gold, leans in tickets:
        for shift in range(len(LABELS)):
            order = LABELS[shift:] + LABELS[:shift]
            shares = teacher(leans, order, first)
            for place in range(len(LABELS)):
                totals[place] += shares[place]
    means = []
    for total in totals:
        means.append(total / (len(tickets) * len(LABELS)))
    return means
# --- answer ends ---


def shown(shares):
    """Shares with two decimals, for a line of output."""
    parts = []
    for share in shares:
        parts.append(f"{share:.2f}")
    return ", ".join(parts)


if __name__ == "__main__":
    got = place_shares(TICKETS, 0.8)
    if abs(sum(got) - 1) > 1e-9:
        print(f"NOT OK: the shares of the places add up to 1; got {shown(got)}")
        sys.exit(1)
    got = place_shares(TICKETS, 0.0)
    if max(got) - min(got) > 1e-9:
        print(f"NOT OK: a teacher that favors no place gives every place 0.25; got {shown(got)}")
        sys.exit(1)

    print(f"shares by place, first to last: {shown(place_shares(TICKETS, 0.8))}")
    print(f"a teacher that favors no place: {shown(place_shares(TICKETS, 0.0))}")
    print("OK")
