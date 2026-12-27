"""Answer to the practice variation: the size before the first doubling
that gained less than the bar, or None. Everything outside the marked
region is the practice starter, unchanged.
Run alone: python practice_answer.py
"""
import sys

# right answers on 1,000 gold tickets, for a student trained on each equal part
# of the 3,200 labels: 8 parts of 400, 4 of 800, 2 of 1,600, and all of them
RUNS = {
    400: [788, 762, 777, 764, 734, 754, 762, 760],
    800: [804, 803, 778, 790],
    1600: [829, 809],
    3200: [835],
}
GOLD = 1000
LEAST = 2.0        # points that a doubling must gain to be worth its price


def percent(right):
    """Right answers among the gold tickets, as a percentage."""
    return 100 * right / GOLD


def mean(values):
    return sum(values) / len(values)


def gains(runs):
    """For each doubling: the size before, the size after, and the points
    gained, from the mean of all the runs of each size."""
    sizes = sorted(runs)
    out = []
    for small, large in zip(sizes, sizes[1:]):
        out.append((small, large, percent(mean(runs[large]) - mean(runs[small]))))
    return out


# --- answer begins ---
def enough(runs, least):
    """The size before the first doubling that gained less than `least`
    points: that many labels were enough. None when every doubling gained
    at least that."""
    for small, large, gain in gains(runs):
        if gain < least:
            return small
    return None
# --- answer ends ---


if __name__ == "__main__":
    got = enough({100: [500], 200: [600], 400: [605]}, 1.0)
    if got != 200:
        print(f"NOT OK: from 200 to 400 the gain is half a point, so 200 were enough; got {got}")
        sys.exit(1)
    got = enough({100: [500], 200: [600], 400: [700]}, 1.0)
    if got is not None:
        print(f"NOT OK: every doubling gained 10 points, so None; got {got}")
        sys.exit(1)
    got = enough({100: [500], 200: [504], 400: [600], 800: [603]}, 1.0)
    if got != 100:
        print(f"NOT OK: two doublings gained too little, and the first one counts: 100; got {got}")
        sys.exit(1)
    got = enough({100: [500], 200: [510]}, 1.0)
    if got is not None:
        print(f"NOT OK: a doubling that gained exactly the bar was worth it, so None; got {got}")
        sys.exit(1)

    print(f"{'doubling':<16}gained")
    for small, large, gain in gains(RUNS):
        step = f"{small} to {large}"
        print(f"{step:<16}{gain:+.1f} points")
    print()
    for least in (LEAST, 1.0):
        size = enough(RUNS, least)
        if size is None:
            print(f"with a bar of {least} points, every doubling was worth its price")
        else:
            print(f"with a bar of {least} points, {size} labels were enough")
    print("\nOK")
