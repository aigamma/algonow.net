"""Shared by the lesson's two test modules: run one file alone in an empty
directory, an independent sum that goes through the student classes one at
a time and adds with math.fsum (where the lesson goes through the teacher's
labels once and keeps running sums), a stable form of the logarithm of a sum
of exponentials, and seeded random teacher outputs."""
import math
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "label_merge"
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
KEEP = {"PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "TEMP", "TMP", "LANG", "LC_ALL", "LC_CTYPE"}
RANDOM = {"seed": 1601, "runs": 2000, "alpha": 1.0}


def run_in_empty_directory(name, place):
    """Run one file by itself with python -I -S and a minimal environment: no
    package, no import path, no siblings. `place` puts the file there."""
    env = {key: value for key, value in os.environ.items() if key.upper() in KEEP}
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


def by_class(fine, class_of):
    """For each student class, in the order its first label appears, the
    exact sum of the probabilities of the labels that belong to it."""
    classes = []
    for label in fine:
        if class_of[label] not in classes:
            classes.append(class_of[label])
    return {coarse: math.fsum(share for label, share in fine.items() if class_of[label] == coarse) for coarse in classes}


def log_sum_exp(values):
    """The logarithm of a sum of exponentials, with the largest value taken out first."""
    largest = max(values)
    return largest + math.log(math.fsum(math.exp(value - largest) for value in values))


def soft(logits):
    """Probabilities from a dictionary of logits."""
    total = log_sum_exp(list(logits.values()))
    return {name: math.exp(value - total) for name, value in logits.items()}


def dirichlet(rng, alpha, count):
    """Random probabilities that add up to one: flat for a large alpha, peaked for a small one."""
    draws = [rng.gammavariate(alpha, 1.0) for _ in range(count)]
    total = sum(draws)
    return [draw / total for draw in draws]


def random_outputs(labels, seed=RANDOM["seed"], runs=RANDOM["runs"], alpha=RANDOM["alpha"]):
    """Seeded random teacher outputs over `labels`."""
    import random
    rng = random.Random(seed)
    return [dict(zip(labels, dirichlet(rng, alpha, len(labels)))) for _ in range(runs)]


def random_mapping(rng, labels):
    """A random student: every label goes to one of one to five classes."""
    classes = [f"class {number}" for number in range(rng.randint(1, 5))]
    return {label: rng.choice(classes) for label in labels}
