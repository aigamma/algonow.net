"""Worked example: train on halves of the labels before buying more.

Orbit bought 3,200 teacher labels and trained a student on them. Should
it buy 3,200 more? The answer that shipped compared two single runs: the
student trained on all the labels, and last month's student, trained on
the first half. The difference was half a point, and the plan was
dropped. One run is one draw, though, and that half was a lucky one.

The rule: before more labels are bought, the student is trained on equal
parts of the labels that are there: each half, each quarter, each
eighth. The mean of the runs of one size is one point of the curve, and
the step from one size to the next is what that doubling gained. The
next doubling costs as many labels as all that came before, and it is
bought only if the last one gained at least the bar.

Input: the right answers of each run on the same 1,000 gold tickets.
All inline. The runs are real: they were recorded from a small student
in a seeded world, and the tests train it again and compare.
Output: the curve, the gain of each doubling, and both answers.
Run alone: python solution.py
"""

TICKETS = ["t1", "t2", "t3", "t4", "t5", "t6", "t7", "t8"]     # to show the cut

# right answers on 1,000 gold tickets, for a student trained on each equal part
# of the 3,200 labels: 8 parts of 400, 4 of 800, 2 of 1,600, and all of them
RUNS = {
    400: [788, 762, 777, 764, 734, 754, 762, 760],
    800: [804, 803, 778, 790],
    1600: [829, 809],
    3200: [835],
}
GOLD = 1000
LEAST = 1.0        # points that a doubling must gain to be worth its price


def parts(items, count):
    """A list cut into `count` equal parts, in order. What is left over
    at the end is not used, so that all parts have the same size."""
    if count < 1 or count > len(items):
        raise ValueError(f"{len(items)} items cannot be cut into {count} parts")
    size = len(items) // count
    out = []
    for start in range(0, size * count, size):
        out.append(items[start:start + size])
    return out


def percent(right):
    """Right answers among the gold tickets, as a percentage."""
    return 100 * right / GOLD


def mean(values):
    return sum(values) / len(values)


def gained_once(runs):
    """What shipped: the gain of the last doubling in points, from one run
    of the largest size and the first run of the size before."""
    sizes = sorted(runs)
    return percent(runs[sizes[-1]][0] - runs[sizes[-2]][0])


def gains(runs):
    """For each doubling: the size before, the size after, and the points
    gained, from the mean of all the runs of each size."""
    sizes = sorted(runs)
    out = []
    for small, large in zip(sizes, sizes[1:]):
        out.append((small, large, percent(mean(runs[large]) - mean(runs[small]))))
    return out


if __name__ == "__main__":
    print("the cut, shown on 8 tickets:")
    for count in (2, 4):
        print(f"  {count} parts: {parts(TICKETS, count)}")

    print(f"\naccuracy on {GOLD:,} gold tickets, in percent, for a student trained on each part\n")
    print(f"{'labels':<8}{'runs':<6}{'lowest':<9}{'mean':<9}highest")
    for size in sorted(RUNS):
        scores = RUNS[size]
        print(f"{size:<8}{len(scores):<6}{percent(min(scores)):<9.1f}{percent(mean(scores)):<9.1f}",
              f"{percent(max(scores)):.1f}", sep="")

    print(f"\n{'doubling':<16}gained")
    for small, large, gain in gains(RUNS):
        step = f"{small} to {large}"
        print(f"{step:<16}{gain:+.1f} points")

    once = gained_once(RUNS)
    small, large, gain = gains(RUNS)[-1]
    print(f"\nas shipped: one run of {large} after one run of {small}: {once:+.1f} points:",
          "buy more" if once >= LEAST else "stop")
    print(f"by the rule: the mean of each size: {gain:+.1f} points:",
          f"buy the next {large} labels" if gain >= LEAST else "stop")

    assert parts(TICKETS, 4) == [["t1", "t2"], ["t3", "t4"], ["t5", "t6"], ["t7", "t8"]]
    assert parts(TICKETS, 3)[-1] == ["t5", "t6"], "what is left over is not used"
    assert mean(RUNS[1600]) == 819 and percent(819) == 81.9
    assert round(once, 1) == 0.6, "as shipped: the whole after the lucky half"
    assert round(gain, 1) == 1.6, "by the rule: the whole after the mean of both halves"
    assert once < LEAST <= gain, "the two answers differ"
    print("\nOK")
