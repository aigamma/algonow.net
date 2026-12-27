"""Practice: change one behavior of the worked example.

How much does a result hang on one summary? Leave each summary out in
turn, measure again, and look at the lowest result. As the file is
written, lowest measures once, with every summary in. Change it so that
it leaves out one summary after another, from both lists, and returns
the lowest result with the place of the summary that was left out. A
result of None, from a list that no longer varies, is passed over.

Expected: the correlation of the values falls from 0.82 to -0.10
without s12.
Run alone: python starter.py   (it prints NOT OK until the change is made)
"""
import math
import sys

# the score of the metric, 0 to 100, and the points of three raters added, 3 to 15
SCORES = {
    "s01": (71, 11),
    "s02": (84, 12),
    "s03": (62, 13),
    "s04": (90, 12),
    "s05": (77, 14),
    "s06": (58, 13),
    "s07": (81, 13),
    "s08": (66, 12),
    "s09": (88, 12),
    "s10": (73, 10),
    "s11": (69, 12),
    "s12": (4, 3),        # an empty summary
}


def mean(values):
    return sum(values) / len(values)


def correlation(xs, ys):
    """How closely two lists rise and fall together: 1 when one is a
    rising straight line of the other, 0 when neither says anything about
    the other, -1 for a falling line. None when one of them does not vary."""
    middle_x = mean(xs)
    middle_y = mean(ys)
    together = 0.0
    spread_x = 0.0
    spread_y = 0.0
    for x, y in zip(xs, ys):
        together += (x - middle_x) * (y - middle_y)
        spread_x += (x - middle_x) ** 2
        spread_y += (y - middle_y) ** 2
    if spread_x == 0 or spread_y == 0:
        return None
    return together / math.sqrt(spread_x * spread_y)


def ranks(values):
    """The rank of each value: 1 for the smallest. Equal values share the
    mean of the ranks that they take up."""
    order = []
    for place, value in enumerate(values):
        order.append((value, place))
    order.sort()
    out = [0.0] * len(values)
    start = 0
    while start < len(order):
        end = start
        while end < len(order) and order[end][0] == order[start][0]:
            end += 1
        shared = (start + 1 + end) / 2
        for value, place in order[start:end]:
            out[place] = shared
        start = end
    return out


def by_rank(xs, ys):
    """The rule: the correlation of the ranks of two lists."""
    return correlation(ranks(xs), ranks(ys))


def lowest(xs, ys, measure):
    """Your change goes here. As shipped: measured once, with every
    summary in, and no place."""
    return measure(xs, ys), None


if __name__ == "__main__":
    got = lowest([1, 2, 3, 4, 20], [3, 1, 4, 2, 20], correlation)
    if got[1] != 4 or round(got[0], 9) != 0.0:
        print(f"NOT OK: without the last pair no agreement is left: (0.0, 4); got {got}")
        sys.exit(1)
    got = lowest([20, 1, 2, 3, 4], [20, 3, 1, 4, 2], correlation)
    if got[1] != 0 or round(got[0], 9) != 0.0:
        print(f"NOT OK: every pair is left out in turn, not only the last: (0.0, 0); got {got}")
        sys.exit(1)
    try:
        got = lowest([1, 1, 1, 2], [1, 2, 3, 0], correlation)
    except TypeError:
        got = ("an error", None)
    if got[1] != 0 or got[0] == "an error":
        print(f"NOT OK: a result of None is passed over; the lowest is at place 0; got {got}")
        sys.exit(1)

    metric = []
    people = []
    for summary, (score, points) in SCORES.items():
        metric.append(score)
        people.append(points)
    names = list(SCORES)
    for name, measure in (("values", correlation), ("ranks", by_rank)):
        least, where = lowest(metric, people, measure)
        whole = measure(metric, people)
        print(f"the correlation of the {name}: {whole:.2f} with all {len(names)} summaries,",
              f"and {least:.2f} without {names[where]}")
    print("\nOK")
