"""Shared by the lesson's tests: where the files are, how to run one alone,
a softmax made another way, and a seeded world with a teacher and a student
that is distilled from it at a temperature of 4. The lesson files do not
import this module, and they run without it."""
import functools
import math
import pathlib
import random
import subprocess
import sys
import tempfile

HERE = pathlib.Path(__file__).resolve().parent
PACKAGE = HERE.parent / "src" / "serving_temperature"
FIXTURES = HERE.parent / "fixtures"

# The seeded world: tickets with four features and one of three labels. The
# true weights below give every ticket its label, by chance in the shares of
# a softmax, so that even the best model is wrong about one ticket in five. A
# teacher has the true weights with a little noise. A student with a weight
# for each label and feature is trained on 600 tickets to give the shares of
# the teacher at a temperature of 4, and is then served on 2,000 other
# tickets. All of this is made up. PAGE names the six of those tickets whose
# scores, to one decimal, are the six tickets of the lesson.
RUN = {"seed": 11901, "train": 600, "held": 2000, "trained_at": 4.0, "steps": 400, "rate": 0.5, "noise": 0.25}
TRUE = [[1.9, -0.6, 0.4, -1.1], [-0.8, 1.6, -0.9, 0.5], [-0.7, -0.9, 1.3, 0.9]]
PAGE = [6, 4, 7, 0, 2, 18]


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


def shares_another_way(scores, temperature=1.0):
    """A softmax made another way: each share is e to the power of its score less the logarithm of the sum."""
    scaled = [score / temperature for score in scores]
    high = max(scaled)
    log_sum = high + math.log(sum(math.exp(value - high) for value in scaled))
    return [math.exp(value - log_sum) for value in scaled]


def scores_of(weights, features):
    return [sum(weight * feature for weight, feature in zip(row, features)) for row in weights]


def draw(rng, count):
    """Seeded tickets: four features, and the label that the true weights give by chance."""
    rows = []
    for _ in range(count):
        features = [round(4 * rng.random() - 2, 1) + 0.0 for _ in TRUE[0]]
        shares = shares_another_way(scores_of(TRUE, features))
        roll, gold = rng.random(), 0
        while roll > shares[gold] and gold < len(TRUE) - 1:
            roll -= shares[gold]
            gold += 1
        rows.append((features, gold))
    return rows


def distill(rows, teacher, temperature, steps, rate):
    """A student that learns the softened shares of the teacher: steps of the slope of the soft loss, which is the
    difference of the shares times the temperature."""
    student = [[0.0] * len(teacher[0]) for _ in teacher]
    targets = [shares_another_way(scores_of(teacher, features), temperature) for features, gold in rows]
    for _ in range(steps):
        slope = [[0.0] * len(teacher[0]) for _ in teacher]
        for (features, gold), target in zip(rows, targets):
            have = shares_another_way(scores_of(student, features), temperature)
            for label in range(len(teacher)):
                miss = (have[label] - target[label]) * temperature
                for place, feature in enumerate(features):
                    slope[label][place] += miss * feature
        for label in range(len(teacher)):
            for place in range(len(teacher[0])):
                student[label][place] -= rate * slope[label][place] / len(rows)
    return student


@functools.lru_cache(maxsize=None)
def world(seed=RUN["seed"]):
    """The teacher, the student distilled from it, and the tickets on which the student is served."""
    rng = random.Random(seed)
    teacher = [[value + RUN["noise"] * (2 * rng.random() - 1) for value in row] for row in TRUE]
    train = draw(rng, RUN["train"])
    held = draw(rng, RUN["held"])
    return teacher, distill(train, teacher, RUN["trained_at"], RUN["steps"], RUN["rate"]), held


def calibration_error(confidences, rights, bins=10):
    """The expected calibration error: over ten bins of confidence, the share of each bin times the distance
    between its mean confidence and its accuracy."""
    total = 0.0
    for number in range(bins):
        inside = [(confidence, right) for confidence, right in zip(confidences, rights) if min(int(confidence * bins), bins - 1) == number]
        if inside:
            total += len(inside) / len(confidences) * abs(sum(confidence for confidence, right in inside) / len(inside) - sum(right for confidence, right in inside) / len(inside))
    return total
