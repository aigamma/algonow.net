"""Score a detector by the pairs it orders rightly.

Orbit scores every support ticket for urgency, and pages a person for a
ticket whose score reaches a threshold. Two versions of the detector were
compared on labeled tickets at the threshold 0.50, by how many tickets
each got right, and version A shipped. But the scores of version B are
simply lower. It flags nothing at 0.50, and at 0.30 it is better than A
is at any threshold. The comparison had measured where the scores sit,
and not how well they tell urgent tickets from the rest.

The rule: take every pair of one urgent ticket and one that is not. Count
the pairs in which the urgent one has the higher score, and count a tie
as half. The share of such pairs is 1 for a perfect order and about one
half for a coin, whatever the threshold and whatever the size of the
scores. It is known as the AUC.

Run alone: python solution.py
"""

THRESHOLD = 0.50

# name, urgent or not, the score of version A, the score of version B
TICKETS = [
    ("t01", True, 0.90, 0.45), ("t02", True, 0.70, 0.40), ("t03", True, 0.55, 0.35),
    ("t04", True, 0.30, 0.30), ("t05", False, 0.60, 0.32), ("t06", False, 0.45, 0.25),
    ("t07", False, 0.40, 0.20), ("t08", False, 0.35, 0.20), ("t09", False, 0.30, 0.15),
    ("t10", False, 0.20, 0.10), ("t11", False, 0.20, 0.10), ("t12", False, 0.10, 0.05),
]


def scored(tickets, column):
    """Every ticket as a pair: urgent or not, and the score in one column."""
    out = []
    for ticket in tickets:
        out.append((ticket[1], ticket[column]))
    return out


def right_at(pairs, threshold):
    """What shipped: how many tickets a threshold gets right. A ticket is
    flagged when its score reaches the threshold."""
    right = 0
    for urgent, score in pairs:
        if (score >= threshold) == urgent:
            right += 1
    return right


def ordered(pairs):
    """The rule: of all pairs of an urgent ticket and one that is not, how
    many have the urgent one higher. A tie counts as half. The count, and
    the number of pairs."""
    high, low = [], []
    for urgent, score in pairs:
        if urgent:
            high.append(score)
        else:
            low.append(score)
    wins = 0.0
    for one in high:
        for other in low:
            if one > other:
                wins += 1.0
            elif one == other:
                wins += 0.5
    return wins, len(high) * len(low)


def auc(pairs):
    """The share of pairs in the right order. It needs at least one
    ticket of each kind."""
    wins, count = ordered(pairs)
    if count == 0:
        raise ValueError("no pair: every ticket is urgent, or none is")
    return wins / count


def best_threshold(pairs):
    """The threshold that gets the most tickets right, among the scores
    themselves, and of two that are equally good the lower one. The
    threshold, and how many tickets it gets right."""
    scores = []
    for urgent, score in pairs:
        scores.append(score)
    best, most = None, -1
    for threshold in sorted(set(scores)):
        right = right_at(pairs, threshold)
        if right > most:
            best, most = threshold, right
    return best, most


def strip(tickets, column):
    """The tickets from the highest score down: u for urgent and n for
    not, with = between two tickets that have the same score."""
    rows = []
    for ticket in tickets:
        rows.append((-ticket[column], ticket[0], ticket[1]))
    rows.sort()
    text, before = "", None
    for minus, name, urgent in rows:
        if before is not None and minus == before:
            text += "="
        elif before is not None:
            text += " "
        if urgent:
            text += "u"
        else:
            text += "n"
        before = minus
    return text


if __name__ == "__main__":
    a, b = scored(TICKETS, 2), scored(TICKETS, 3)
    count = len(TICKETS)
    print(f"at the threshold {THRESHOLD:.2f}: A gets {right_at(a, THRESHOLD)} of {count} tickets "
          f"right, B gets {right_at(b, THRESHOLD)} of {count}")
    for name, pairs in (("A", a), ("B", b)):
        wins, total = ordered(pairs)
        print(f"by pairs: {name} has {wins} of {total} pairs in the right order, {auc(pairs):.2f}")
    for name, pairs in (("A", a), ("B", b)):
        threshold, right = best_threshold(pairs)
        print(f"at its own best threshold, {threshold:.2f}: {name} gets {right} of {count} right")
    print()
    print(f"A, highest score first: {strip(TICKETS, 2)}")
    print(f"B, highest score first: {strip(TICKETS, 3)}")

    assert right_at(a, THRESHOLD) > right_at(b, THRESHOLD), "at 0.50 version A looks better"
    assert auc(b) > auc(a), "by pairs version B orders the tickets better"
    assert ordered(a) == (26.5, 32) and ordered(b) == (31.0, 32), "the pairs, a tie as a half"
    assert best_threshold(b)[1] > best_threshold(a)[1], "at its own threshold B gets more right"
    assert right_at(b, THRESHOLD) == 8, "at 0.50 version B flags nothing"
    assert auc([(True, 0.3), (False, 0.3)]) == 0.5, "one score for every ticket gives one half"
    print("OK")
