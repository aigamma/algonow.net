"""Shared by the lesson's two test modules: run one file alone in an empty
directory, independent versions of the two losses built on a log-sum-exp
(where the lesson divides exponentials), the textbook formulas for their
slopes (where the lesson measures them), the value the scaled soft loss
tends to at a high temperature, and seeded random logits."""
import math
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "soft_loss_scale"
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
KEEP = {"PATH", "PATHEXT", "SYSTEMROOT", "WINDIR", "SYSTEMDRIVE", "COMSPEC", "TEMP", "TMP", "LANG", "LC_ALL", "LC_CTYPE"}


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


def log_probabilities(logits, temperature=1.0):
    """The logarithm of every probability, through a log-sum-exp."""
    scaled = [value / temperature for value in logits]
    top = max(scaled)
    log_total = top + math.log(math.fsum(math.exp(value - top) for value in scaled))
    return [value - log_total for value in scaled]


def probabilities(logits, temperature=1.0):
    return [math.exp(value) for value in log_probabilities(logits, temperature)]


def cross_entropy(student, label):
    return -log_probabilities(student)[label]


def divergence(student, teacher, temperature):
    """KL from the teacher's softened distribution to the student's, from log probabilities."""
    log_p, log_q = log_probabilities(teacher, temperature), log_probabilities(student, temperature)
    return math.fsum(math.exp(a) * (a - b) for a, b in zip(log_p, log_q))


def hard_slopes(student, label):
    """The textbook slope of the label loss: the student's probabilities, minus 1 at the label."""
    return [probability - (index == label) for index, probability in enumerate(probabilities(student))]


def soft_slopes(student, teacher, temperature):
    """The textbook slope of the soft loss: (student - teacher) probabilities, over the temperature."""
    p, q = probabilities(teacher, temperature), probabilities(student, temperature)
    return [(b - a) / temperature for a, b in zip(p, q)]


def high_temperature_limit(student, teacher):
    """What T * T * soft loss tends to as T grows: the spread of the logit
    differences, over twice the number of classes."""
    gaps = [a - b for a, b in zip(student, teacher)]
    middle = math.fsum(gaps) / len(gaps)
    return math.fsum((gap - middle) ** 2 for gap in gaps) / (2 * len(gaps))


def random_logits(rng, classes):
    return [round(rng.uniform(-3, 5), 2) for _ in range(classes)]


def near_pair(rng, classes, noise=1.5):
    """A teacher, and a student that is a noisy copy of it: the usual state of
    a distillation run after a while. The label is the teacher's first choice."""
    teacher = random_logits(rng, classes)
    student = [round(value + rng.uniform(-noise, noise), 2) for value in teacher]
    return student, teacher, teacher.index(max(teacher))
