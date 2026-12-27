"""Ask the teacher twice for a floor on its errors.

Orbit distills a ticket classifier from a large teacher model, and the
teacher does not always give the same answer. Before the labels of a
whole run were bought, the teacher was asked twice about twenty tickets.
It gave the same label twice for 17 of them, and the plan said that 85
percent of its labels are right. But a label that comes twice can be
wrong twice.

The rule: count the tickets whose two labels differ. Where they differ,
at least one of the two is wrong, so that count is a floor under the
wrong labels of both askings together. Where they are the same nothing
is known, and that part is checked by hand.

Run alone: python solution.py
"""

# twenty tickets: the label of the first asking, the label of the second
# asking, and the label that a support lead wrote by hand afterwards
FIRST = [
    "billing", "billing", "billing", "access", "bug",
    "billing", "billing", "access", "bug", "billing",
    "billing", "access", "refund", "access", "billing",
    "billing", "access", "refund", "bug", "billing",
]
SECOND = [
    "billing", "billing", "billing", "access", "bug",
    "refund", "billing", "bug", "bug", "billing",
    "billing", "access", "refund", "access", "billing",
    "billing", "access", "billing", "bug", "billing",
]
BY_HAND = [
    "billing", "billing", "refund", "access", "bug",
    "refund", "billing", "access", "bug", "refund",
    "billing", "access", "refund", "bug", "billing",
    "refund", "access", "billing", "bug", "billing",
]


def differing(first, second):
    """How many tickets got two different labels."""
    count = 0
    for one, two in zip(first, second, strict=True):
        if one != two:
            count += 1
    return count


def right_as_shipped(first, second):
    """What shipped: the share of tickets with the same label twice,
    read as the share of labels that are right."""
    return (len(first) - differing(first, second)) / len(first)


def wrong_at_least(first, second):
    """The rule: the share of all labels of both askings that is wrong
    at the least. Two labels that differ hold at least one wrong one."""
    return differing(first, second) / (len(first) + len(second))


def by_count(item):
    """A key for sorted: the largest count first, equal counts by name."""
    pair, count = item
    return (-count, pair)


def wavering(first, second):
    """The pairs of labels that one ticket got, each with its number of
    tickets, the most frequent pair first."""
    counts = {}
    for one, two in zip(first, second, strict=True):
        if one != two:
            pair = tuple(sorted((one, two)))
            counts[pair] = counts.get(pair, 0) + 1
    return sorted(counts.items(), key=by_count)


def told(pairs):
    """Pairs of labels and their counts as one line of text."""
    parts = []
    for (one, two), count in pairs:
        parts.append(f"{one} and {two} ({count})")
    return ", ".join(parts)


def wrong(labels, by_hand):
    """How many labels are not the one that was written by hand."""
    count = 0
    for label, true in zip(labels, by_hand, strict=True):
        if label != true:
            count += 1
    return count


def hidden(first, second, by_hand):
    """How many tickets got the same label twice, and a wrong one."""
    count = 0
    for one, two, true in zip(first, second, by_hand, strict=True):
        if one == two and one != true:
            count += 1
    return count


if __name__ == "__main__":
    tickets = len(FIRST)
    differ = differing(FIRST, SECOND)
    same = tickets - differ
    print(f"{tickets} tickets, each labeled twice by the teacher")
    print()
    print("as shipped, a label that comes twice is taken for right")
    print(f"  the same twice for {same} of {tickets} tickets: "
          f"the plan says that {right_as_shipped(FIRST, SECOND):.1%} of the labels are right")
    print("with the rule, two labels that differ hold at least one wrong label")
    print(f"  {differ} tickets differ: at least {differ} of the {2 * tickets} labels are wrong, "
          f"{wrong_at_least(FIRST, SECOND):.1%} or more")
    pairs = wavering(FIRST, SECOND)
    print(f"  the teacher wavers between {told(pairs)}")
    print("checked by hand afterwards")
    first_wrong = wrong(FIRST, BY_HAND)
    both_wrong = first_wrong + wrong(SECOND, BY_HAND)
    twice_wrong = hidden(FIRST, SECOND, BY_HAND)
    print(f"  the first asking is right for {tickets - first_wrong} of {tickets} tickets: "
          f"{(tickets - first_wrong) / tickets:.1%}")
    print(f"  {both_wrong} of the {2 * tickets} labels are wrong, and {2 * twice_wrong} of them "
          f"are in the {same} tickets with the same label twice")

    assert differ == 3 and same == 17, "three of twenty tickets got two labels"
    assert right_as_shipped(FIRST, SECOND) == 0.85, "the share that the plan took for right"
    assert wrong_at_least(FIRST, SECOND) == 0.075, "three of forty labels"
    assert pairs == [(("billing", "refund"), 2), (("access", "bug"), 1)], "the two pairs"
    assert first_wrong == 6 and both_wrong == 11, "by hand, the first asking is wrong six times"
    assert differ <= both_wrong, "the floor holds: no fewer labels are wrong than tickets differ"
    assert twice_wrong == 4, "four tickets got the same wrong label twice"
    assert differing(FIRST, FIRST) == 0, "one asking differs from itself nowhere"
    assert tuple(sorted(("refund", "billing"))) == ("billing", "refund"), "a pair in one order"
    assert sorted([(("a", "b"), 1), (("c", "d"), 2)], key=by_count)[0] == (("c", "d"), 2), "largest"
    print("OK")
