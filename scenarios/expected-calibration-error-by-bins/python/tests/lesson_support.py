"""Shared by the lesson's two test modules: run one file alone in an empty
directory, the bins, the table, and both errors over exact fractions (where
the lesson uses floats), and seeded random predictions."""
import os
import shutil
import subprocess
import sys
import tempfile
from fractions import Fraction
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "calibration_error"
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


def exact(confidence):
    """A confidence as the decimal number it was written as."""
    return Fraction(str(confidence))


def exact_bin(confidence, bins):
    return min(int(exact(confidence) * bins), bins - 1)


def group_gap(members):
    """|mean confidence - accuracy| of one group of (confidence, right) pairs, exactly."""
    confidence = sum(exact(value) for value, _ in members) / len(members)
    accuracy = Fraction(sum(1 for _, right in members if right), len(members))
    return confidence, accuracy, abs(confidence - accuracy)


def exact_table(predictions, bins):
    """Per bin: None when empty, else (count, mean confidence, accuracy)."""
    rows = []
    for index in range(bins):
        members = [pair for pair in predictions if exact_bin(pair[0], bins) == index]
        rows.append(None if not members else (len(members),) + group_gap(members)[:2])
    return rows


def exact_error(predictions, bins):
    return sum(Fraction(row[0], len(predictions)) * abs(row[1] - row[2]) for row in exact_table(predictions, bins) if row)


def exact_equal_count_error(predictions, bins):
    ordered = sorted(predictions, key=lambda pair: (exact(pair[0]), pair[1]))
    size = len(ordered) // bins
    groups = [ordered[start:start + size] for start in range(0, len(ordered), size)]
    return sum(Fraction(len(group), len(ordered)) * group_gap(group)[2] for group in groups)


def random_predictions(rng, count=None):
    """One to forty predictions with confidences in thousandths; a prediction
    is right a little less often than its confidence says."""
    count = count or rng.randint(1, 40)
    predictions = []
    for _ in range(count):
        confidence = rng.randint(0, 1000) / 1000
        predictions.append((confidence, rng.random() < confidence * 0.8))
    return predictions
