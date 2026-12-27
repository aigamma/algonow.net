"""Shared by the lesson's tests: where the files are, how to run one alone,
and a small seeded classifier that is trained with the lesson's own loss.
The lesson files do not import this module, and they run without it."""
import functools
import pathlib
import random
import subprocess
import sys
import tempfile

HERE = pathlib.Path(__file__).resolve().parent
PACKAGE = HERE.parent / "src" / "first_loss"
FIXTURES = HERE.parent / "fixtures"

# The seeded run: 600 tickets with 8 numbers each and one of 3 classes; the
# numbers of a class lie around a center of its own. The model is one layer
# of weights, started small, and trained for 400 steps on batches of 32
# with a learning rate of 0.1; 200 tickets are held out. The 8 numbers
# stand in for what the layers under a new last layer give. All of this is
# made up: it shows what a first loss says about one small run, and not
# what any real fine-tuning run looks like.
RUN = {"seed": 14101, "examples": 600, "features": 8, "classes": 3, "held": 200, "steps": 400, "batch": 32, "rate": 0.1, "scale": 0.01}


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


@functools.lru_cache(maxsize=None)
def tickets(seed=RUN["seed"], shares=None):
    """The seeded tickets: a tuple of (numbers, class). With `shares` the classes are that common."""
    rng = random.Random(seed)
    centers = [[rng.gauss(0, 1) for _ in range(RUN["features"])] for _ in range(RUN["classes"])]
    out = []
    for _ in range(RUN["examples"]):
        roll, label = rng.random(), 0
        if shares is None:
            label = int(roll * RUN["classes"])
        else:
            while label < len(shares) - 1 and roll >= sum(shares[:label + 1]):
                label += 1
        out.append((tuple(centers[label][place] + rng.gauss(0, 1.5) for place in range(RUN["features"])), label))
    return tuple(out)


def scores_of(weights, numbers, bias=None):
    """What a layer of weights gives for one ticket: a score for each class."""
    return [sum(weight * number for weight, number in zip(row, numbers)) + (bias[place] if bias else 0.0) for place, row in enumerate(weights)]


def trained(chances, loss, seed, summed=False, scale=RUN["scale"], outputs=RUN["classes"], steps=RUN["steps"], mixed=False, data=None, bias=None, adam=None, clip=None):
    """One run of the small classifier with the lesson's chances and loss. With `summed` the loss of a batch is the
    sum over its examples, as it shipped, and so is the slope that a step follows. A step is the learning rate times
    the slope; with `adam` (a learning rate) it is that rate times the slope divided by its own recent size, the way
    Adam takes steps; with `clip` a slope longer than that is cut to that length first. Returns the losses that the
    run logged, the loss on the held-out tickets at the end, the share of them that it sorts right, and the number of
    steps that were cut."""
    rng = random.Random(seed)
    data = tickets() if data is None else data
    held, rest = data[:RUN["held"]], list(data[RUN["held"]:])
    if mixed:
        keyed = sorted((rng.random(), label) for numbers, label in rest)
        rest = [(numbers, keyed[place][1]) for place, (numbers, label) in enumerate(rest)]
    weights = [[rng.gauss(0, scale) for _ in range(RUN["features"])] for _ in range(outputs)]
    logged, cut = [], 0
    first = [[0.0] * RUN["features"] for _ in range(outputs)]
    second = [[0.0] * RUN["features"] for _ in range(outputs)]
    for step in range(steps + 1):
        rows = [rest[int(rng.random() * len(rest))] for _ in range(RUN["batch"])]
        losses = [loss(scores_of(weights, numbers, bias), label) for numbers, label in rows]
        logged.append(sum(losses) if summed else sum(losses) / len(rows))
        if step == steps:
            break
        slope = [[0.0] * RUN["features"] for _ in range(outputs)]
        for numbers, label in rows:
            given = chances(scores_of(weights, numbers, bias))
            for place in range(outputs):
                pull = (given[place] - (1.0 if place == label else 0.0)) / (1 if summed else len(rows))
                for feature in range(RUN["features"]):
                    slope[place][feature] += pull * numbers[feature]
        if clip is not None:
            length = sum(value * value for row in slope for value in row) ** 0.5
            if length > clip:
                cut += 1
                slope = [[value * clip / length for value in row] for row in slope]
        for place in range(outputs):
            for feature in range(RUN["features"]):
                if adam is None:
                    weights[place][feature] -= RUN["rate"] * slope[place][feature]
                    continue
                first[place][feature] = 0.9 * first[place][feature] + 0.1 * slope[place][feature]
                second[place][feature] = 0.999 * second[place][feature] + 0.001 * slope[place][feature] ** 2
                weights[place][feature] -= adam * (first[place][feature] / (1 - 0.9 ** (step + 1))) / ((second[place][feature] / (1 - 0.999 ** (step + 1))) ** 0.5 + 1e-8)
    at_end = sum(loss(scores_of(weights, numbers, bias), label) for numbers, label in held) / len(held)
    right = sum(1 for numbers, label in held if max(range(outputs), key=lambda place: scores_of(weights, numbers, bias)[place]) == label)
    return logged, at_end, right / len(held), cut


def fresh_loss(loss, seed, data, count, bias=None, scale=RUN["scale"]):
    """The loss of a fresh model, before any step, as a mean over `count` seeded tickets of the training part."""
    rng = random.Random(seed)
    rest = data[RUN["held"]:]
    weights = [[rng.gauss(0, scale) for _ in range(RUN["features"])] for _ in range(RUN["classes"])]
    rows = [rest[int(rng.random() * len(rest))] for _ in range(count)]
    return sum(loss(scores_of(weights, numbers, bias), label) for numbers, label in rows) / count
