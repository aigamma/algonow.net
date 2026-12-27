"""Shared by the lesson's tests: where the files are, how to run one alone,
and a seeded world of small classifiers that are trained one row at a
time, with a checkpoint every twenty steps. The lesson files do not import
this module, and they run without it."""
import math
import pathlib
import random
import subprocess
import sys
import tempfile

HERE = pathlib.Path(__file__).resolve().parent
PACKAGE = HERE.parent / "src" / "settled_average"
FIXTURES = HERE.parent / "fixtures"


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


# The measurement: a hundred seeded runs of a classifier with two weights.
RUN = {"seed": 11700, "runs": 100, "weights": 2, "rate": 0.4, "steps": 240, "every": 20, "far": 5.0,
       "held": 1200, "validation": 200, "page_run": 84, "page_rows": 117296}
SIX = (1.6, -1.1, 0.8, -0.5, 1.2, -0.9)


def true_of(count):
    """Made-up true weights for a classifier with that many weights, all of one length."""
    raw = []
    for place in range(count):
        raw.append(SIX[place % 6] * (1.0 if (place // 6) % 2 == 0 else 0.7))
    want = math.sqrt(sum(value * value for value in SIX))
    have = math.sqrt(sum(value * value for value in raw))
    return [value * want / have for value in raw]


def chance(score):
    return 1.0 / (1.0 + math.exp(-score))


def draw(rng, count, true):
    """Seeded rows: features between minus two and two, and an answer that the true weights make likely."""
    rows = []
    for _ in range(count):
        features = [round(4 * rng.random() - 2, 1) + 0.0 for _ in true]
        score = sum(feature * weight for feature, weight in zip(features, true))
        rows.append((features, 1 if rng.random() < chance(score) else 0))
    return rows


def flat(rows):
    """Rows in the form of the lesson: two features and the answer in one tuple."""
    return [(features[0], features[1], answer) for features, answer in rows]


def loss_of(weights, rows):
    """The loss of the lesson for any number of weights, written another way: for each row the score of its
    right answer, in a form that stays exact for a score of any size."""
    total = 0.0
    for features, answer in rows:
        right = sum(feature * weight for feature, weight in zip(features, weights)) * (1 if answer == 1 else -1)
        total += math.log1p(math.exp(-abs(right))) + max(-right, 0.0)
    return total / len(rows)


def run(seed, true, rate, steps=240, every=20, far=5.0, decay=False, each_step=False):
    """One run from a start far from the true weights: every step sees one new row. Returns the checkpoints."""
    rng = random.Random(seed)
    weights = [-far * value for value in true]
    saved = []
    for step in range(1, steps + 1):
        features, answer = draw(rng, 1, true)[0]
        miss = chance(sum(feature * weight for feature, weight in zip(features, weights))) - answer
        now = rate * (1 - (step - 1) / steps) if decay else rate
        weights = [weight - now * miss * feature for weight, feature in zip(weights, features)]
        if step % every == 0 or each_step:
            saved.append(list(weights))
    return saved


def average_another_way(checkpoints):
    """The mean of checkpoints by places, with no zip."""
    mean = [0.0] * len(checkpoints[0])
    for checkpoint in checkpoints:
        for place in range(len(mean)):
            mean[place] += checkpoint[place] / len(checkpoints)
    return mean


def hidden_run(seed, true, rate=0.15, steps=400):
    """A model with one hidden number: score = out * (two weights . features). Turning the sign of all three
    numbers around gives the same model, so two runs can end in mirror images. Returns the mean of the
    checkpoints of the second half of the run: two weights and the number that goes out."""
    rng = random.Random(seed)
    inner = [0.6 * (2 * rng.random() - 1), 0.6 * (2 * rng.random() - 1)]
    out = 0.6 * (2 * rng.random() - 1)
    tail = []
    for step in range(1, steps + 1):
        features, answer = draw(rng, 1, true)[0]
        hidden = inner[0] * features[0] + inner[1] * features[1]
        miss = chance(out * hidden) - answer
        out, inner = out - rate * miss * hidden, [inner[0] - rate * miss * out * features[0], inner[1] - rate * miss * out * features[1]]
        if step % 20 == 0 and step > steps // 2:
            tail.append([inner[0], inner[1], out])
    return average_another_way(tail)


def hidden_loss(model, rows):
    return loss_of([model[2] * model[0], model[2] * model[1]], rows)
