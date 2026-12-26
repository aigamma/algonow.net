"""Shared by the lesson's two test modules: run one file alone in an empty
directory, the two losses found another way (class by class), the best single
chance found by a search, and a seeded set of tickets with a small classifier
that is fitted to it under any weights."""
import math
import os
import random
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "class_weights"
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
KEEP_IN_ENV = {"PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "TEMP", "TMP", "LANG", "LC_ALL", "LC_CTYPE"}
RUN = {"seed": 7501, "train": 4000, "test": 4000, "rate": 0.05, "shift": 1.5}


def run_in_empty_directory(name, place):
    """Run one file by itself with python -I -S and a minimal environment: no
    package, no import path, no siblings. `place` puts the file there."""
    env = {key: value for key, value in os.environ.items() if key.upper() in KEEP_IN_ENV}
    with tempfile.TemporaryDirectory() as empty:
        place(Path(empty) / name)
        return subprocess.run([sys.executable, "-I", "-S", name], cwd=empty, env=env,
                              capture_output=True, text=True, timeout=60)


def run_alone(name):
    """Copy one lesson file by itself into an empty directory and run it there."""
    return run_in_empty_directory(name, lambda target: shutil.copyfile(PACKAGE / name, target))


def run_source_alone(source):
    """Run an edited copy of a lesson file by itself in an empty directory."""
    return run_in_empty_directory("lesson.py", lambda target: target.write_text(source, encoding="utf-8", newline="\n"))


def expected(name):
    return (FIXTURES / name).read_text(encoding="utf-8")


def loss_another_way(labels, chances, weights):
    """The weighted mean loss, class by class: for each class the sum of
    the logarithms of the chances that its tickets gave to it, times the
    weight of the class, and all of that over the weight of all tickets."""
    total = 0.0
    weight = 0.0
    for label in sorted(set(labels)):
        logs = [math.log(chance if label == 1 else 1 - chance) for own, chance in zip(labels, chances) if own == label]
        total -= weights[label] * math.fsum(logs)
        weight += weights[label] * len(logs)
    return total / weight


def best_constant_by_search(labels, weights, steps=1000):
    """The one chance that gives the lowest weighted loss when every
    ticket gets it, found by trying 999 values."""
    ones = sum(weights[label] for label in labels if label == 1)
    zeros = sum(weights[label] for label in labels if label == 0)
    return min((place / steps for place in range(1, steps)), key=lambda chance: -ones * math.log(chance) - zeros * math.log(1 - chance))


def tickets(count, rng):
    """`count` tickets with one number each: around 0 for a ticket that
    needs nobody, and around 1.5 for one that needs a person, which five
    tickets in a hundred do. Returns (numbers, labels)."""
    numbers, labels = [], []
    for _ in range(count):
        label = 1 if rng.random() < RUN["rate"] else 0
        labels.append(label)
        numbers.append(rng.gauss(RUN["shift"] * label, 1.0))
    return numbers, labels


def data(seed=RUN["seed"]):
    """The seeded tickets to fit on and the seeded tickets to test on."""
    rng = random.Random(seed)
    return tickets(RUN["train"], rng), tickets(RUN["test"], rng)


def fit(numbers, labels, weights, rounds=40):
    """A classifier with two parameters, chance = 1 / (1 + exp(-(a + b *
    number))), fitted to the weighted loss by Newton steps, which reach
    the lowest loss in a few rounds. Returns (a, b)."""
    a = b = 0.0
    for _ in range(rounds):
        g_a = g_b = h_aa = h_ab = h_bb = 0.0
        for number, label in zip(numbers, labels):
            chance = 1 / (1 + math.exp(-(a + b * number)))
            weight = weights[label]
            g_a += weight * (chance - label)
            g_b += weight * (chance - label) * number
            curve = weight * chance * (1 - chance)
            h_aa += curve
            h_ab += curve * number
            h_bb += curve * number * number
        size = h_aa * h_bb - h_ab * h_ab
        a -= (h_bb * g_a - h_ab * g_b) / size
        b -= (h_aa * g_b - h_ab * g_a) / size
    return a, b


def chances_of(model, numbers):
    a, b = model
    return [1 / (1 + math.exp(-(a + b * number))) for number in numbers]
