"""Shared by the lesson's tests: where the files are, how to run one alone,
the loss, the training, and both sweeps made another way, and 200 seeded
tasks. The lesson files do not import this module, and they run without it."""
import functools
import math
import pathlib
import random
import subprocess
import sys
import tempfile

HERE = pathlib.Path(__file__).resolve().parent
PACKAGE = HERE.parent / "src" / "fresh_trials"
FIXTURES = HERE.parent / "fixtures"

# The seeded tasks: 200 of them. Each has 30 rows to train on and 30 to
# validate on, of two numbers and a label, with numbers that are 3 to 12
# times as large in one task as in another, so that the best learning rate
# differs from task to task; starting weights near zero; and the five
# rates of the lesson in an order of its own. All of this is made up.
RUN = {"seed": 12301, "tasks": 200, "rows": 30, "steps": 20, "rates": [3.0, 1.0, 0.3, 0.1, 0.03], "low": 3, "high": 12}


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


def score_of(weights, row):
    """The score of a row, held between -30 and 30 as the lesson holds it."""
    return max(-30.0, min(30.0, weights[0] + sum(weight * number for weight, number in zip(weights[1:], row))))


def loss_another_way(weights, rows):
    """The mean loss straight from the scores, in the form that stays
    exact for large ones: log(1 + exp(-|s|)), and s itself where the score
    is on the wrong side."""
    total = 0.0
    for row in rows:
        score = score_of(weights, row[:-1])
        total += math.log1p(math.exp(-abs(score))) + max(-score if row[-1] == 1 else score, 0.0)
    return total / len(rows)


def trained_another_way(weights, rows, rate, steps):
    """Gradient descent that changes nothing it is handed: a new tuple of
    weights for every step."""
    weights = tuple(weights)
    for _ in range(steps):
        misses = [1 / (1 + math.exp(-score_of(weights, row[:-1]))) - row[-1] for row in rows]
        slope = [sum(misses)] + [sum(miss * row[place] for miss, row in zip(misses, rows)) for place in range(len(weights) - 1)]
        weights = tuple(weight - rate * part / len(rows) for weight, part in zip(weights, slope))
    return weights


def sweep_another_way(start, rates, rows, held_out, steps):
    """Every trial from the start, with nothing that could be shared."""
    return [(loss_another_way(trained_another_way(start, rows, rate, steps), held_out), rate) for rate in rates]


def chained_another_way(start, rates, rows, held_out, steps):
    """What shipped, said openly: every trial begins with the weights that
    the trial before it ended with."""
    results, weights = [], tuple(start)
    for rate in rates:
        weights = trained_another_way(weights, rows, rate, steps)
        results.append((loss_another_way(weights, held_out), rate))
    return results


def shuffled(rng, items):
    """A seeded order, drawn from random() alone."""
    order = list(items)
    for place in range(len(order) - 1, 0, -1):
        other = int(rng.random() * (place + 1))
        order[place], order[other] = order[other], order[place]
    return order


@functools.lru_cache(maxsize=None)
def tasks(seed=RUN["seed"], count=RUN["tasks"]):
    """Seeded tasks: for each the rows to train on, the rows to validate
    on, the starting weights, and the order in which the rates are tried."""
    rng = random.Random(seed)
    out = []
    for _ in range(count):
        scale = RUN["low"] + (RUN["high"] - RUN["low"]) * rng.random()
        truth = [rng.random() * 2 - 1, rng.random() * 2 - 1, rng.random() * 2 - 1]
        sets = []
        for _ in range(2):
            rows = []
            for _ in range(RUN["rows"]):
                first, second = scale * (rng.random() * 2 - 1), scale * (rng.random() * 2 - 1)
                score = truth[0] + (truth[1] * first + truth[2] * second) / scale * 2
                rows.append((round(first, 2), round(second, 2), 1 if score + (rng.random() * 2 - 1) * 0.6 > 0 else 0))
            sets.append(tuple(rows))
        start = tuple(round(0.2 * (rng.random() * 2 - 1), 2) for _ in range(3))
        out.append((sets[0], sets[1], start, tuple(shuffled(rng, RUN["rates"]))))
    return tuple(out)
