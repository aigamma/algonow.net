"""Worked example: check a metric against people by rank, not by value.

Orbit scores summaries of support conversations with an automatic
metric, from 0 to 100. Before the metric was used to choose between
prompts, twelve summaries were also rated by three people, and the two
were compared. The comparison that shipped was the correlation of the
values: 0.82, and the metric was trusted. But one of the twelve was an
empty summary, which the metric and the people both put at the very
bottom. That one summary carried the whole number.

The rule: replace each value by its rank, 1 for the smallest, and let
equal values share the mean of the ranks that they take up. Then
correlate the ranks. A rank says where a summary stands, and not how far
away it lies, so one summary far out cannot carry the result.

Input: twelve summaries, each with the score of the metric and the
points of three raters added. All inline.
Output: the two ranks of each summary, and both correlations.
Run alone: python solution.py
"""
import math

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


if __name__ == "__main__":
    metric = []
    people = []
    for summary, (score, points) in SCORES.items():
        metric.append(score)
        people.append(points)
    metric_ranks = ranks(metric)
    people_ranks = ranks(people)

    print(f"{len(SCORES)} summaries: the score of the metric, and the points of three raters\n")
    print(f"{'summary':<9}{'metric':<8}{'people':<8}{'rank by metric':<16}rank by people")
    for place, summary in enumerate(SCORES):
        print(f"{summary:<9}{metric[place]:<8}{people[place]:<8}{metric_ranks[place]:<16}",
              f"{people_ranks[place]}", sep="")

    shipped = correlation(metric, people)
    ruled = by_rank(metric, people)
    print(f"\nas shipped: the correlation of the values: {shipped:.2f}")
    print(f"by the rule: the correlation of the ranks: {ruled:.2f}")

    assert ranks([10, 30, 20]) == [1.0, 3.0, 2.0]
    assert ranks([10, 20, 20, 30]) == [1.0, 2.5, 2.5, 4.0], "equal values share a rank"
    assert round(correlation([1, 2, 3], [10, 20, 30]), 9) == 1.0, "a rising straight line"
    assert round(correlation([1, 2, 3, 4], [1, 2, 4, 50]), 2) == 0.81, "a rising curve"
    assert round(by_rank([1, 2, 3, 4], [1, 2, 4, 50]), 9) == 1.0, "by rank a curve is a line"
    assert correlation([5, 5, 5], [1, 2, 3]) is None, "a list that does not vary"
    assert (round(shipped, 2), round(ruled, 2)) == (0.82, 0.10)
    print("\nOK")
