"""Shared by the lesson's tests: where the files are, how to run one alone,
the loss and its slopes made another way, seeded batches that a working loop
can learn, and loops and batches that are broken in known ways."""
import math
import pathlib
import random
import subprocess
import sys
import tempfile

HERE = pathlib.Path(__file__).resolve().parent
PACKAGE = HERE.parent / "src" / "one_batch"
FIXTURES = HERE.parent / "fixtures"

RUN = {"seed": 11101, "batches": 100, "size": 8, "margin": 0.2}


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


def loss_another_way(weights, batch):
    """The mean loss written as one formula for each example: the log of 1
    plus e to the minus score, with the sign of the score turned for a label
    of 0."""
    total = 0.0
    for features, label in batch:
        score = weights[-1] + sum(weight * value for weight, value in zip(weights, features))
        total += math.log1p(math.exp(-score if label == 1 else score))
    return total / len(batch)


def slopes_another_way(weights, batch, nudge=1e-6):
    """The slope of the loss for each weight, measured: the loss with the
    weight a little higher, less the loss with it a little lower."""
    slopes = []
    for place in range(len(weights)):
        higher = list(weights)
        lower = list(weights)
        higher[place] += nudge
        lower[place] -= nudge
        slopes.append((loss_another_way(higher, batch) - loss_another_way(lower, batch)) / (2 * nudge))
    return slopes


def batches(count=RUN["batches"], seed=RUN["seed"], size=RUN["size"], margin=RUN["margin"]):
    """Seeded batches that a working loop can learn: two numbers between 0
    and 1 for each example, and the label 1 when the first is larger than
    the second by more than the margin, 0 when it is smaller by more than
    the margin; a pair in between is drawn again. Every batch has both
    labels. Only random() is drawn from, whose sequence for a seed Python
    guarantees."""
    rng = random.Random(seed)
    out = []
    while len(out) < count:
        batch = []
        while len(batch) < size:
            first, second = round(rng.random(), 2), round(rng.random(), 2)
            if abs(first - second) > margin:
                batch.append(((first, second), 1 if first > second else 0))
        if 0 < sum(label for features, label in batch) < size:
            out.append(batch)
    return out


def broken_steps(step, slopes_of):
    """Loops that are broken in known ways, each as a step with the
    signature of the lesson's: built on the repaired step and on the slopes
    of the lesson."""
    def never_warms_up(weights, batch, rate):
        return step(weights, batch, 0.0)

    def wrong_sign(weights, batch, rate):
        return [weight + rate * slope for weight, slope in zip(weights, slopes_of(weights, batch))]

    def bias_only(weights, batch, rate):
        return weights[:-1] + [weights[-1] - rate * slopes_of(weights, batch)[-1]]

    def a_thousandth(weights, batch, rate):
        return step(weights, batch, rate / 1000)

    return {"the rate stays at zero": never_warms_up, "the sign of the step is turned": wrong_sign, "only the last weight is trained": bias_only, "the rate is a thousandth": a_thousandth}


def broken_batches():
    """Batches that are broken in known ways, each as a function of a batch."""
    def one_label(batch):
        return [(features, 1) for features, label in batch]

    def shifted(batch):
        labels = [label for features, label in batch]
        return [(features, labels[place - 1]) for place, (features, label) in enumerate(batch)]

    def no_input(batch):
        return [((0.0, 0.0), label) for features, label in batch]

    return {"every label is 1": one_label, "the labels are shifted by one example": shifted, "every input is zero": no_input}
