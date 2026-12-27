"""Shared by the lesson's tests: where the files are, how to run one alone,
ranks and both correlations made another way, and seeded sets of summaries in
which the relation between the metric and the people is known."""
import pathlib
import random
import statistics
import subprocess
import sys
import tempfile

HERE = pathlib.Path(__file__).resolve().parent
PACKAGE = HERE.parent / "src" / "rank_agreement"
FIXTURES = HERE.parent / "fixtures"

RUN = {"seed": 10901, "sets": 1000, "summaries": 12}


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


def ranks_another_way(values):
    """The rank of a value from its definition: the number of values that
    are smaller, and then the middle of the places that it and its equals
    take up."""
    return [sum(1 for other in values if other < value) + (sum(1 for other in values if other == value) + 1) / 2 for value in values]


def correlation_another_way(xs, ys):
    """The correlation of the statistics module, or None for a list that
    does not vary."""
    try:
        return statistics.correlation(xs, ys)
    except statistics.StatisticsError:
        return None


def by_rank_another_way(xs, ys):
    return correlation_another_way(ranks_another_way(xs), ranks_another_way(ys))


def pairs_alike(xs, ys):
    """A rival: of the pairs of summaries that neither list ties, how many
    both lists put in the same order; and how many such pairs there are."""
    alike = usable = 0
    for first in range(len(xs)):
        for second in range(first + 1, len(xs)):
            if xs[first] != xs[second] and ys[first] != ys[second]:
                usable += 1
                alike += (xs[first] < xs[second]) == (ys[first] < ys[second])
    return alike, usable


def sets(kind, count=RUN["sets"], size=RUN["summaries"], seed=RUN["seed"]):
    """Seeded sets of summaries as (metric scores, points of the people).
    Every summary has a quality in the upper half of the scale, and three
    raters give 1 to 5 points each for it, with some disagreement. The
    metric is of one of four kinds: "unrelated" scores have nothing to do
    with the quality; "broken" is the same with the last summary replaced by
    an empty one, which the metric scores 0 to 10 and every rater gives 1
    point; "line" follows the quality in a straight line with some noise;
    "curve" follows its sixth power. Only random() is drawn from, whose
    sequence for a seed Python guarantees."""
    rng = random.Random(seed)

    def whole(low, high):
        return low + int(rng.random() * (high - low + 1))

    def rater(quality):
        return max(1, min(5, 1 + round(4 * quality + (rng.random() - 0.5) * 1.6)))

    out = []
    for _ in range(count):
        metric, people = [], []
        for place in range(size):
            quality = 0.5 + 0.5 * rng.random()
            points = rater(quality) + rater(quality) + rater(quality)
            if kind in ("unrelated", "broken"):
                score = whole(55, 95)
            elif kind == "curve":
                score = round(100 * quality ** 6 + (rng.random() - 0.5) * 6)
            else:
                score = round(30 + 60 * quality + (rng.random() - 0.5) * 12)
            metric.append(score)
            people.append(points)
        if kind == "broken":
            metric[-1] = whole(0, 10)
            people[-1] = 3
        out.append((metric, people))
    return out
