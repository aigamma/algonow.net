"""Practice: change one behavior of the worked example.

The worked example throws away every question on which the judge changed its
mind: 5 of the 12. Keep them instead. Write half_points: each of the two
judgments of a question gives half a point to the prompt it picks. A question
that the judge decides the same way twice is still worth a whole point, and
one on which it only picked the first answer gives half a point to each
prompt.

Hint: start with points = {"A": 0.0, "B": 0.0}. For every question, add 0.5
to points[pick("AB", a_first)] and 0.5 to points[pick("BA", b_first)]. The
worked pick already turns a position into a prompt for either order.

Expected: A has 6.5 points and B has 5.5, of 12. The lead of A is as small as
in the worked example, and no question was thrown away.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
from collections import Counter
import sys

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


def half_points(verdicts):
    """Your change goes here. As shipped it gives a whole point for every
    judgment; each judgment should be worth half a point."""
    points = {"A": 0.0, "B": 0.0}
    for question, a_first, b_first in verdicts:
        points[pick("AB", a_first)] += 1
        points[pick("BA", b_first)] += 1
    return points


if __name__ == "__main__":
    count = len(VERDICTS)
    points = half_points(VERDICTS)
    if points["A"] + points["B"] != count:
        print(f"NOT OK: every question is worth one point in all, so {count} questions give {count} points; got {points['A'] + points['B']}")
        print("Give half a point for each of the two judgments of a question.")
        sys.exit(1)
    if points != {"A": 6.5, "B": 5.5}:
        print(f"NOT OK: A has 6.5 points and B has 5.5; got {points}")
        sys.exit(1)
    split = half_points([("q", "first", "first")])
    if split != {"A": 0.5, "B": 0.5}:
        print(f"NOT OK: a question on which the judge picked the first answer both times gives half a point to each prompt; got {split}")
        sys.exit(1)

    fair = both_orders(VERDICTS)
    print("half a point for each judgment:")
    print(f"  A {points['A']} points, B {points['B']} points, of {count}")
    print(f"a win only when the judge picks the same prompt twice: A {fair['A']}, B {fair['B']}, {fair['tie']} ties")
    print(f"the {fair['tie']} ties give each prompt {fair['tie'] / 2} points")

    assert points["A"] == fair["A"] + fair["tie"] / 2 and points["B"] == fair["B"] + fair["tie"] / 2
    print("\nOK")
