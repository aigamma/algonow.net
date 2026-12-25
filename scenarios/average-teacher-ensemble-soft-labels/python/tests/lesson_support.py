"""Shared by the lesson's two test modules: run one file alone in an empty
directory, exact averages with fractions (no floating point), an independent
vote, and seeded random probability rows."""
import os
import shutil
import subprocess
import sys
import tempfile
from collections import Counter
from fractions import Fraction
from pathlib import Path

PACKAGE = Path(__file__).resolve().parents[1] / "src" / "teacher_ensemble"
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


def exact(value):
    """A probability written with a few decimals, as the exact fraction it means."""
    return Fraction(str(value))


def exact_average(rows, weights=None):
    """The (weighted) mean of each class as exact fractions."""
    weights = [1] * len(rows) if weights is None else weights
    total = sum(Fraction(weight) for weight in weights)
    width = len(rows[0])
    return [sum(exact(row[index]) * Fraction(weight) for row, weight in zip(rows, weights)) / total for index in range(width)]


def exact_top(values, labels):
    """The label of the largest value; the earliest label wins a tie."""
    best = max(values)
    return labels[[index for index, value in enumerate(values) if value == best][0]]


def counted_vote(rows, labels):
    """A vote written another way: count each teacher's top label with a
    Counter and break ties by the order of the labels."""
    counts = Counter(exact_top([exact(value) for value in row], labels) for row in rows)
    most = max(counts.values())
    return [label for label in labels if counts[label] == most][0]


def random_rows(rng, teachers, classes):
    """Probability rows in steps of 0.05 that each sum to exactly 1."""
    rows = []
    for _ in range(teachers):
        cuts = sorted(rng.randint(0, 20) for _ in range(classes - 1))
        steps = [b - a for a, b in zip([0] + cuts, cuts + [20])]
        rows.append([round(step * 0.05, 2) for step in steps])
    return rows
