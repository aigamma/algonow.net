"""Worked example: ask a pairwise judge twice, once in each order.

Orbit compares two prompts by asking a judge model which of two answers is
better. The harness always showed prompt A's answer first, and a judge tends
to favor the answer it reads first. A won 9 of 12 questions, and the team was
about to ship it. This file asks every question in both orders and gives a
prompt the win only when the judge picks it both times.

Input: the judge's verdicts for twelve questions in both orders, inline.
Output: the count that shipped, the count from both orders, and how often the
judge chose the answer it read first.
Run alone: python solution.py
"""
from collections import Counter

# Each question was judged twice: once with prompt A's answer shown first,
# and once with prompt B's answer shown first. A verdict names the position
# of the answer the judge preferred.
VERDICTS = [
    # question, with A's answer first, with B's answer first
    ("q01", "first", "second"),
    ("q02", "first", "first"),
    ("q03", "second", "first"),
    ("q04", "first", "second"),
    ("q05", "first", "first"),
    ("q06", "first", "first"),
    ("q07", "second", "first"),
    ("q08", "first", "second"),
    ("q09", "first", "first"),
    ("q10", "second", "first"),
    ("q11", "first", "second"),
    ("q12", "first", "first"),
]


def pick(order, verdict):
    """The prompt the judge chose. `order` is "AB" when A's answer was shown
    first and "BA" when B's was; `verdict` is the position it preferred."""
    if verdict not in ("first", "second"):
        raise ValueError(f"a verdict is first or second, not {verdict!r}")
    return order[0] if verdict == "first" else order[1]


def one_order(verdicts, order):
    """The wins from one pass alone. What shipped is the pass with "AB"."""
    tally = Counter()
    for question, a_first, b_first in verdicts:
        verdict = a_first if order == "AB" else b_first
        tally[pick(order, verdict)] += 1
    return tally


def both_orders(verdicts):
    """A prompt wins a question only when the judge picks it in both orders.
    A judge that changes its mind with the order has decided nothing: a tie."""
    tally = Counter()
    for question, a_first, b_first in verdicts:
        once = pick("AB", a_first)
        again = pick("BA", b_first)
        tally[once if once == again else "tie"] += 1
    return tally


def first_picks(verdicts):
    """In how many judgments the judge chose the answer it read first. A
    judge with no taste for position would do so about half the time."""
    first = 0
    for question, a_first, b_first in verdicts:
        for order, verdict in (("AB", a_first), ("BA", b_first)):
            if pick(order, verdict) == order[0]:
                first += 1
    return first


if __name__ == "__main__":
    count = len(VERDICTS)
    print(f"{count} questions, each judged twice: once with A's answer first, once with B's\n")
    shipped = one_order(VERDICTS, "AB")
    print("what shipped, A's answer always first:")
    print(f"  A wins {shipped['A']}, B wins {shipped['B']}")

    print("\nboth orders, and a win only when the judge picks the same prompt twice:")
    print("  question   A shown first   B shown first   result")
    for question, a_first, b_first in VERDICTS:
        once, again = pick("AB", a_first), pick("BA", b_first)
        print(f"  {question:<10} picks {once:<9} picks {again:<9} {once if once == again else 'tie'}")
    fair = both_orders(VERDICTS)
    print(f"  A wins {fair['A']}, B wins {fair['B']}, {fair['tie']} ties")

    first = first_picks(VERDICTS)
    turned = one_order(VERDICTS, "BA")
    print(f"\nthe judge chose the answer it read first in {first} of {2 * count} judgments ({first / (2 * count):.1%})")
    print(f"shown second every time, A would have lost {turned['A']} to {turned['B']}")

    assert (shipped["A"], shipped["B"]) == (9, 3), "what shipped: a clear lead for A"
    assert (fair["A"], fair["B"], fair["tie"]) == (4, 3, 5), "both orders: 4 to 3, and 5 ties"
    assert sum(fair.values()) == count and fair["A"] <= shipped["A"]
    assert (turned["A"], turned["B"]) == (4, 8), "the same answers, the other order, the other winner"
    print("\nOK")
