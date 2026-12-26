"""Shared by the lesson's two test modules: run one file alone in an empty
directory, the loss and the ranking made another way, and a seeded set of
labeled points with some labels flipped, with three models to score it: class
centers from the other half of the set, the nearest neighbors, and a second
annotator."""
import math
import os
import random
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "loss_review"
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
KEEP_IN_ENV = {"PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "TEMP", "TMP", "LANG", "LC_ALL", "LC_CTYPE"}
RUN = {"seed": 8701, "examples": 1000, "flipped": 0.05, "spread": 1.0}
CLASSES = ["bug", "billing", "account"]
CENTERS = {"bug": (0.0, 0.0), "billing": (3.0, 0.0), "account": (1.5, 2.6)}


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


def loss_another_way(label, probabilities):
    """The loss another way: the logarithm of one over the probability, in
    base two, turned into the natural logarithm."""
    return math.log2(1 / max(probabilities[label], 1e-9)) * math.log(2)


def ranked_another_way(examples):
    """The ranking another way: two stable sorts, by number and then by the
    loss made another way, highest first; a stable sort keeps the earlier of
    two equal losses in front."""
    numbered = [(loss_another_way(label, probabilities), number) for number, (label, probabilities) in enumerate(examples, start=1)]
    by_number = sorted(numbered, key=lambda pair: pair[1])
    return [number for score, number in sorted(by_number, key=lambda pair: pair[0], reverse=True)]


def points(seed=RUN["seed"]):
    """A seeded set of labeled points: three classes around three centers,
    and about one label in twenty flipped to another class. Returns the
    points, the true classes, and the labels in the file."""
    rng = random.Random(seed)
    where, truth, labels = [], [], []
    for _ in range(RUN["examples"]):
        true = rng.choice(CLASSES)
        center = CENTERS[true]
        where.append((rng.gauss(center[0], RUN["spread"]), rng.gauss(center[1], RUN["spread"])))
        truth.append(true)
        label = true
        if rng.random() < RUN["flipped"]:
            label = rng.choice([name for name in CLASSES if name != true])
        labels.append(label)
    return where, truth, labels


def centers_of(where, labels):
    """The mean point of each class, as the labels say."""
    sums = {name: [0.0, 0.0, 0] for name in CLASSES}
    for (x, y), label in zip(where, labels):
        sums[label][0] += x
        sums[label][1] += y
        sums[label][2] += 1
    return {name: (total_x / count, total_y / count) for name, (total_x, total_y, count) in sums.items()}


def by_centers(point, centers):
    """The probability of each class for a point: a bell around each center."""
    weights = {name: math.exp(-((point[0] - x) ** 2 + (point[1] - y) ** 2) / (2 * RUN["spread"] ** 2)) for name, (x, y) in centers.items()}
    total = sum(weights.values())
    return {name: weight / total for name, weight in weights.items()}


def held_out(where, labels):
    """Each example with the probabilities of a model that did not see it:
    the centers for the even examples come from the odd ones, and the other
    way round. Returns examples in the form of the lesson."""
    models = [centers_of(where[1::2], labels[1::2]), centers_of(where[0::2], labels[0::2])]
    return [(labels[index], by_centers(where[index], models[index % 2])) for index in range(len(where))]


def by_neighbors(where, labels, k, itself):
    """Each example with the probabilities from its k nearest neighbors, one
    vote for each neighbor and a tenth of a vote for every class. `itself`
    says whether an example counts as its own neighbor: a model that has
    learned its training set by heart."""
    out = []
    for index, (x, y) in enumerate(where):
        distances = sorted(((x - other_x) ** 2 + (y - other_y) ** 2, other) for other, (other_x, other_y) in enumerate(where) if itself or other != index)
        votes = {name: 0.1 for name in CLASSES}
        for distance, other in distances[:k]:
            votes[labels[other]] += 1
        total = sum(votes.values())
        out.append((labels[index], {name: vote / total for name, vote in votes.items()}))
    return out


def second_annotator(truth, seed):
    """Labels from a second annotator, who also gets about one in twenty wrong."""
    rng = random.Random(seed)
    labels = []
    for true in truth:
        label = true
        if rng.random() < RUN["flipped"]:
            label = rng.choice([name for name in CLASSES if name != true])
        labels.append(label)
    return labels
