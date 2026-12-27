"""Shared by the lesson's tests: where the files are, how to run one alone,
the teacher and both ways of asking made another way, and 2,000 seeded
tickets. The lesson files do not import this module, and they run without
it."""
import functools
import math
import pathlib
import random
import subprocess
import sys
import tempfile

HERE = pathlib.Path(__file__).resolve().parent
PACKAGE = HERE.parent / "src" / "option_order"
FIXTURES = HERE.parent / "fixtures"

LABELS = ("billing", "access", "bug", "other")

# The seeded tickets: 2,000 of them. For each, the teacher leans to every
# label by a number from -1 to 1, and to one label by up to 2.4 more. The
# stand-in teacher of the lesson adds 0.8 to the score of whatever option
# stands first. All of this is made up.
RUN = {"seed": 12501, "tickets": 2000, "first": 0.8, "most": 2.4}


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


def asked_another_way(leans, order, adds):
    """What a teacher answers, as a dictionary from each label to its
    share: the weights are worked out with exp alone and divided by their
    sum. `adds` is what each place adds to a score, first place first."""
    lean = dict(zip(LABELS, leans))
    weights = {label: math.exp(lean[label] + adds[place]) for place, label in enumerate(order)}
    whole = math.fsum(weights.values())
    return {label: weights[label] / whole for label in LABELS}


def turned(shift):
    """The labels with the label at `shift` first, and the rest after it in their order."""
    return tuple(LABELS[(shift + place) % len(LABELS)] for place in range(len(LABELS)))


def rule_another_way(leans, adds):
    """The shares of the rule, label by label: for each label, its shares in the four rotations, and their mean."""
    return {label: math.fsum(asked_another_way(leans, turned(shift), adds)[label] for shift in range(len(LABELS))) / len(LABELS) for label in LABELS}


def highest(shares):
    """The label with the largest share; of two equal ones, the one that comes first in the list of labels."""
    return max(LABELS, key=lambda label: (shares[label], -LABELS.index(label)))


def shuffled(rng, items):
    """A seeded order, drawn from random() alone."""
    order = list(items)
    for place in range(len(order) - 1, 0, -1):
        other = int(rng.random() * (place + 1))
        order[place], order[other] = order[other], order[place]
    return order


@functools.lru_cache(maxsize=None)
def tickets(seed=RUN["seed"], count=RUN["tickets"]):
    """Seeded tickets: for each, how much the teacher leans to every label, and an order of the labels for a
    rival that asks once in an order of chance."""
    rng = random.Random(seed)
    out = []
    for _ in range(count):
        favored = int(rng.random() * len(LABELS))
        leans = [round(2 * rng.random() - 1, 3) for _ in LABELS]
        leans[favored] = round(leans[favored] + RUN["most"] * rng.random(), 3)
        out.append((tuple(leans), tuple(shuffled(rng, LABELS))))
    return tuple(out)
