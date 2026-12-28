"""Shared by the lesson's tests: where the files are, how to run one alone,
and a small classifier that is trained on seeded points. The lesson files do
not import this module, and they run without it."""
import functools
import math
import operator
import pathlib
import random
import subprocess
import sys
import tempfile

HERE = pathlib.Path(__file__).resolve().parent
PACKAGE = HERE.parent / "src" / "soft_target"
FIXTURES = HERE.parent / "fixtures"

# The seeded classifier. A ticket is a point of five numbers, and there are four classes. Each class has a middle,
# drawn anew for every run, and a ticket of the class is its middle plus noise, so that the classes run into each
# other and no model can tell them apart every time. The model has a score for each class: a weight for each number
# of the point, and one more. It is trained on 40 tickets for 300 steps on all of them at once, with the targets of
# the lesson, and then asked about 600 tickets that it has not seen. A run is told by four numbers: how often the
# model is right, how sure it is on average, the gap between what it says and how often it is right, bin by bin,
# and its loss on those tickets, against targets without a soft share.
#
# The points are made up; the numbers show what a target does to a model that is trained on a few examples for a
# long time, and what the other ways of holding it back do.
RUN = {"seed": 16501, "runs": 24, "classes": 4, "numbers": 5, "train": 40, "test": 600, "steps": 300, "rate": 0.5, "noise": 1.15, "held": 10}


def run_alone(name):
    """Copy one lesson file alone into an empty directory and run it there
    with python -I -S: no package, no fixtures, no site, no user settings."""
    with tempfile.TemporaryDirectory() as folder:
        target = pathlib.Path(folder) / name
        target.write_bytes((PACKAGE / name).read_bytes())
        return subprocess.run([sys.executable, "-I", "-S", name], cwd=folder, capture_output=True, text=True, timeout=120)


def run_source_alone(source):
    """Run an edited copy of a lesson file the same way."""
    with tempfile.TemporaryDirectory() as folder:
        target = pathlib.Path(folder) / "edited.py"
        target.write_text(source, encoding="utf-8", newline="\n")
        return subprocess.run([sys.executable, "-I", "-S", "edited.py"], cwd=folder, capture_output=True, text=True, timeout=120)


def expected(name):
    return (FIXTURES / name).read_text(encoding="utf-8")


def drawn(rng, shares=None):
    """A way to draw tickets of one run: points with a one at the end, and their labels."""
    middles = [[rng.gauss(0, 1) for _ in range(RUN["numbers"])] for _ in range(RUN["classes"])]

    def draw(count):
        points, labels = [], []
        for _ in range(count):
            label = rng.randrange(RUN["classes"]) if shares is None else rng.choices(range(RUN["classes"]), shares)[0]
            points.append(tuple(middle + rng.gauss(0, RUN["noise"]) for middle in middles[label]) + (1.0,))
            labels.append(label)
        return points, labels
    return draw


def says(weights, point):
    """What the model says for a point: the shares of the classes."""
    scores = [sum(map(operator.mul, row, point)) for row in weights]
    top = max(scores)
    raised = [math.exp(score - top) for score in scores]
    total = sum(raised)
    return [value / total for value in raised]


def fit(points, labels, targets, steps=None, rate=None, decay=0.0, watch=None):
    """Train the scores of every class on all points at once: each weight moves by the mean over the points of what
    the model says less what is wanted, times the number of the point. With decay, every weight but the last of a
    class is pulled towards zero. With watch, the weights with the lowest loss on those tickets are kept."""
    steps = RUN["steps"] if steps is None else steps
    rate = RUN["rate"] if rate is None else rate
    width = len(points[0])
    weights = [[0.0] * width for _ in targets[0]]
    wanted = [targets[label] for label in labels]
    best, lowest = None, None
    for step in range(steps):
        pulls = [[0.0] * width for _ in weights]
        for point, want in zip(points, wanted):
            for pull, said, share in zip(pulls, says(weights, point), want):
                off = said - share
                pull[:] = [old + off * number for old, number in zip(pull, point)]
        for row, pull in zip(weights, pulls):
            row[:] = [weight - rate * (move / len(points) + (decay * weight if place < width - 1 else 0.0)) for place, (weight, move) in enumerate(zip(row, pull))]
        if watch is not None and step % 10 == 9:
            now = told(weights, *watch)[3]
            if lowest is None or now < lowest:
                best, lowest = [row[:] for row in weights], now
    return best if watch is not None else weights


def told(weights, points, labels, heat=1.0):
    """How a model does on tickets: the share that it has right, how sure it is on average, the gap between the two
    bin by bin (ten bins of how sure it is), and its loss. With heat, every score is divided by it first."""
    scaled = [[weight / heat for weight in row] for row in weights]
    right = sure = loss = 0.0
    bins = [[0, 0.0, 0] for _ in range(10)]
    for point, label in zip(points, labels):
        said = says(scaled, point)
        top = max(range(len(said)), key=said.__getitem__)
        right += top == label
        sure += said[top]
        loss -= math.log(max(said[label], 1e-300))
        one = bins[min(9, int(said[top] * 10))]
        one[0] += 1
        one[1] += said[top]
        one[2] += top == label
    count = len(points)
    return right / count, sure / count, sum(abs(said - hits) / count for size, said, hits in bins if size), loss / count


def heat_for(weights, points, labels):
    """The number to divide the scores by, so that the loss on some held-out tickets is lowest: tried on a grid."""
    best, lowest = 1.0, told(weights, points, labels)[3]
    for step in range(1, 81):
        heat = 0.25 * 1.06 ** step
        now = told(weights, points, labels, heat)[3]
        if now < lowest:
            best, lowest = heat, now
    return best


@functools.lru_cache(maxsize=None)
def measured(seed=RUN["seed"], runs=RUN["runs"]):
    """Many runs of the classifier, each with its own classes and tickets. For each way of training: the mean of
    how often the model is right, how sure it is, the gap bin by bin, and the loss, on tickets it has not seen."""
    from soft_target import solution
    rng = random.Random(seed)
    classes = RUN["classes"]
    hard = [solution.target(label, classes) for label in range(classes)]
    soft = {share: [solution.target(label, classes, share) for label in range(classes)] for share in (0.1, 0.2)}
    sums = {}

    def add(name, found):
        sums[name] = [total + value for total, value in zip(sums.get(name, [0.0] * 4), found)]
    for _ in range(runs):
        draw = drawn(rng)
        points, labels = draw(RUN["train"])
        test = draw(RUN["test"])
        add("hard", told(fit(points, labels, hard), *test))
        for share, targets in soft.items():
            add(("soft", share), told(fit(points, labels, targets), *test))
        for decay in (0.01, 0.03, 0.1):
            add(("decay", decay), told(fit(points, labels, hard, decay=decay), *test))
        for units in (2.0, 0.5):
            moved = [tuple(number * units for number in point[:-1]) + (1.0,) for point in points]
            moved_test = [tuple(number * units for number in point[:-1]) + (1.0,) for point in test[0]], test[1]
            rate = RUN["rate"] / units ** 2
            add(("soft", 0.1, units), told(fit(moved, labels, soft[0.1], rate=rate), *moved_test))
            add(("decay", 0.03, units), told(fit(moved, labels, hard, rate=rate, decay=0.03), *moved_test))
        part, held = RUN["train"] - RUN["held"], (points[-RUN["held"]:], labels[-RUN["held"]:])
        add("early stop", told(fit(points[:part], labels[:part], hard, watch=held), *test))
        few = fit(points[:part], labels[:part], hard)
        add("heat", told(few, *test, heat_for(few, *held)))
        add(("hard", "long"), told(fit(points, labels, hard, steps=4 * RUN["steps"]), *test))
        add(("soft", 0.1, "long"), told(fit(points, labels, soft[0.1], steps=4 * RUN["steps"]), *test))
    return {name: [round(total / runs, 3) for total in totals] for name, totals in sums.items()}


# For the practice variation the classes are not equally common: 70, 20, 7 and 3 in 100 tickets.
UNEVEN = (0.70, 0.20, 0.07, 0.03)


@functools.lru_cache(maxsize=None)
def practice_measured(seed=RUN["seed"] + 7, runs=RUN["runs"]):
    """Many runs of the classifier on classes that are not equally common, with targets without a soft share, with
    the soft share spread evenly as the starter ships it, and spread by the share of each class as the answer has
    it. For each: how often the model is right, how sure it is, and what it says on average for the rarest class,
    over tickets it has not seen; and the share of those tickets that are of the rarest class."""
    from soft_target import practice_answer, starter
    rng = random.Random(seed)
    classes = RUN["classes"]
    sums, rare = {}, 0.0
    for _ in range(runs):
        draw = drawn(rng, UNEVEN)
        points, labels = draw(RUN["train"])
        test = draw(RUN["test"])
        counts = [labels.count(label) for label in range(classes)]
        rare += test[1].count(classes - 1) / len(test[1])
        for name, targets in (("hard", [practice_answer.target(label, counts) for label in range(classes)]), ("shipped", [starter.target(label, counts, 0.1) for label in range(classes)]),
                              ("answer", [practice_answer.target(label, counts, 0.1) for label in range(classes)])):
            weights = fit(points, labels, targets)
            right, sure = told(weights, *test)[:2]
            said = sum(says(weights, point)[classes - 1] for point in test[0]) / len(test[0])
            sums[name] = [total + value for total, value in zip(sums.get(name, [0.0] * 3), (right, sure, said))]
    out = {name: [round(total / runs, 3) for total in totals] for name, totals in sums.items()}
    out["rare"] = round(rare / runs, 3)
    return out
